import { apiClient } from "@/Lib/Api/Clients";
import { ENDPOINTS } from "@/Lib/Api/Endpoints";
import type {
  AskRequest,
  AskResponse,
  AssistantStatus,
} from "@/Features/Assistant/Types/Assistant.types";

export const getAssistantStatus = (signal?: AbortSignal) =>
  apiClient.get<AssistantStatus>(ENDPOINTS.assistant.status, undefined, signal);

/** Answers 503 (ApiError code "ASSISTANT_UNAVAILABLE") until the backend has an AI provider. */
export const askAssistant = (body: AskRequest) => apiClient.post<AskResponse>(ENDPOINTS.assistant.ask, body);
