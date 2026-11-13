import { apiClient } from "@/Lib/Api/Clients";
import { ENDPOINTS } from "@/Lib/Api/Endpoints";
import type {
  HistoryCreate,
  HistoryEntry,
  HistoryListParams,
  HistoryUpdate,
} from "@/Features/HealthHistory/Types/History.types";
import type { Pet } from "@/Features/Pets/Types/Pet.types";
import type { Page } from "@/Shared/Types/Api.types";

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
