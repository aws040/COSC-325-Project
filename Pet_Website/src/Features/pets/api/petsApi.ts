import { API_BASE_URL } from "@/Config/env";
import { apiClient, ApiError } from "@/lib/api/clients";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { getAuthToken } from "@/lib/api/token";
import { notifyUnauthorized } from "@/lib/api/interceptors";
import type { Page, ApiErrorBody } from "@/Shared/types/api.types";
import type {
  Pet,
  PetCreate,
  PetUpdate,
  PetListParams,
  VetBrief,
} from "../types/pet.types";

export const listPets = (params: PetListParams = {}, signal?: AbortSignal) =>
  apiClient.get<Page<Pet>>(ENDPOINTS.pets, params, signal);
export const getPet = (id: number, signal?: AbortSignal) =>
  apiClient.get<Pet>(ENDPOINTS.pet(id), undefined, signal);
export const createPet = (body: PetCreate) =>
  apiClient.post<Pet>(ENDPOINTS.pets, body);
export const updatePet = (id: number, body: PetUpdate) =>
  apiClient.patch<Pet>(ENDPOINTS.pet(id), body);
export const listVeterinarians = (q: string, signal?: AbortSignal) =>
  apiClient.get<Page<VetBrief>>(
    ENDPOINTS.veterinarians,
    { q, limit: 20 },
    signal,
  );

export async function uploadPetPhoto(id: number, file: File): Promise<Pet> {
  const body = new FormData();
  body.append("file", file);
  const token = getAuthToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${ENDPOINTS.petPhoto(id)}`, {
      method: "PUT",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "The photo could not be uploaded. Check your connection and try again.",
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) notifyUnauthorized();
    const error = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "UPLOAD_ERROR",
      error?.fields?.file ??
        error?.message ??
        "The photo could not be uploaded.",
      error?.fields,
    );
  }
  return data as Pet;
}
