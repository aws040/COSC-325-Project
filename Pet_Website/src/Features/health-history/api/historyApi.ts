import { apiClient } from "@/lib/api/clients";
import { ENDPOINTS } from "@/lib/api/endpoints";
import type {
  HistoryCreate,
  HistoryEntry,
  HistoryListParams,
  HistoryUpdate,
} from "@/Features/health-history/types/history.types";
import type { Pet } from "@/Features/pets/types/pet.types";
import type { Page } from "@/Shared/types/api.types";

export function listHistory(petId: number, params: HistoryListParams = {}, signal?: AbortSignal) {
  return apiClient.get<Page<HistoryEntry>>(ENDPOINTS.petHistory(petId), params, signal);
}

export function createHistoryEntry(petId: number, body: HistoryCreate) {
  return apiClient.post<HistoryEntry>(ENDPOINTS.petHistory(petId), body);
}

export function updateHistoryEntry(entryId: number, body: HistoryUpdate) {
  return apiClient.patch<HistoryEntry>(ENDPOINTS.historyEntry(entryId), body);
}

export function deleteHistoryEntry(entryId: number) {
  return apiClient.delete(ENDPOINTS.historyEntry(entryId));
}

/** The history page needs the pet's name and photo for its header. (If the pets feature gets
 *  its own getPet(), this can be swapped for it.) Works for the owner and the assigned vet. */
export function getPetForHistory(petId: number, signal?: AbortSignal) {
  return apiClient.get<Pet>(ENDPOINTS.pet(petId), undefined, signal);
}
