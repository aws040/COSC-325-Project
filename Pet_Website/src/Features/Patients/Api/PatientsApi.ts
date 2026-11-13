import { apiClient } from "@/Lib/Api/Clients";
import { ENDPOINTS } from "@/Lib/Api/Endpoints";
import type { Pet } from "@/Features/Pets/Types/Pet.types";
import type { Page } from "@/Shared/Types/Api.types";

/** Pets whose owners picked the logged-in veterinarian as their vet. */
export function listPatients(params: { page?: number; limit?: number } = {}, signal?: AbortSignal) {
  return apiClient.get<Page<Pet>>(ENDPOINTS.myPatients, params, signal);
}
