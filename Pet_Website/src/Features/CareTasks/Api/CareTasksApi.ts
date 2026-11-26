import { apiClient } from "@/Lib/Api/Clients";
import { ENDPOINTS } from "@/Lib/Api/Endpoints";
import type { Page } from "@/Shared/Types/Api.types";
import type {
  CareTask,
  CareTaskCreate,
  CareTaskListParams,
  CareTaskUpdate,
} from "../Types/CareTask.types";

export function listCareTasks(
  petId: number,
  params: CareTaskListParams = {},
  signal?: AbortSignal,
) {
  return apiClient.get<Page<CareTask>>(
    ENDPOINTS.petCareTasks(petId),
    params,
    signal,
  );
}

export function createCareTask(petId: number, body: CareTaskCreate) {
  return apiClient.post<CareTask>(ENDPOINTS.petCareTasks(petId), body);
}

export function updateCareTask(
  petId: number,
  taskId: number,
  body: CareTaskUpdate,
) {
  return apiClient.patch<CareTask>(ENDPOINTS.careTask(petId, taskId), body);
}

export function completeCareTask(petId: number, taskId: number) {
  return apiClient.post<CareTask>(ENDPOINTS.completeCareTask(petId, taskId));
}

export function deleteCareTask(petId: number, taskId: number) {
  return apiClient.delete(ENDPOINTS.careTask(petId, taskId));
}
