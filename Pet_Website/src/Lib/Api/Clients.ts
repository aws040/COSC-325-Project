import { API_BASE_URL } from "@/Config/Env";
import type { ApiErrorBody } from "@/Shared/Types/Api.types";
import { notifyUnauthorized } from "./Interceptors";
import { getAuthToken } from "./Token";

/** Thrown for every failed request. For validation errors, `fields` holds a message per field. */
export class ApiError extends Error {
  readonly status: number; // 0 means the server could not be reached at all
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

function buildUrl(path: string, query?: object): string {
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

interface RequestOptions {
  query?: object;
  body?: unknown;
  signal?: AbortSignal;
}

const PUBLIC_PATHS = ["/auth/login", "/auth/register"];

function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some((p) => path.startsWith(p));
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (!isPublicPath(path)) {
    const token = getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let body: string | undefined;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error; // cancelled on purpose
    throw new ApiError(0, "NETWORK_ERROR", "Can’t reach the server. Check your connection and try again.");
  }

  const data = await readJson(response);

  if (!response.ok) {
    const err = (data as Partial<ApiErrorBody> | null)?.error;
    if (response.status === 401 && !isPublicPath(path)) notifyUnauthorized();
    throw new ApiError(
      response.status,
      err?.code ?? "ERROR",
      err?.message ?? `Something went wrong (error ${response.status}).`,
      err?.fields,
    );
  }

  return data as T; // 204 responses have no body: data is null
}

/** Use this for every call to the Python backend. It adds the login token and turns
 *  error responses into ApiError. */
export const apiClient = {
  get: <T>(path: string, query?: object, signal?: AbortSignal) =>
    request<T>("GET", path, { query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, { body }),
  delete: <T = void>(path: string) => request<T>("DELETE", path),
};
