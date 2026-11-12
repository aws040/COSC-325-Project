import { apiClient } from "@/Lib/api/clients";
import { ENDPOINTS } from "@/Lib/api/endpoints";
import type { Pet } from "@/Features/pets/types/pet.types";
import type { Page } from "@/Shared/types/api.types";

/** Pets whose owners picked the logged-in veterinarian as their vet. */
export function listPatients(params: { page?: number; limit?: number } = {}, signal?: AbortSignal) {
  return apiClient.get<Page<Pet>>(ENDPOINTS.myPatients, params, signal);
}
