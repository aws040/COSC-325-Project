import { ROUTES } from "@/Config/Routes";

/**
 * Where to go after signing in: the page the person originally wanted (RequireAuth stores it as
 * a path string or a whole location object), or the Overview. Only paths inside this site are accepted.
 */
export function getPostLoginPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  let path: string | null = null;
  if (typeof from === "string") {
    path = from;
  } else if (from && typeof from === "object") {
    const { pathname, search, hash } = from as { pathname?: unknown; search?: unknown; hash?: unknown };
    if (typeof pathname === "string") {
      path = pathname + (typeof search === "string" ? search : "") + (typeof hash === "string" ? hash : "");
    }
  }
  if (!path || !path.startsWith("/") || path.startsWith("//")) return ROUTES.overview;
  const pathname = path.split(/[?#]/)[0];
  if (pathname === ROUTES.signIn || pathname === ROUTES.register) return ROUTES.overview;
  return path;
}
