import { apiClient } from "@/lib/api/clients";
import { ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AskRequest,
  AskResponse,
  AssistantStatus,
} from "@/Features/assistant/types/assistant.types";

export const getAssistantStatus = (signal?: AbortSignal) =>
  apiClient.get<AssistantStatus>(ENDPOINTS.assistant.status, undefined, signal);

/** Answers 503 (ApiError code "ASSISTANT_UNAVAILABLE") until the backend has an AI provider. */
export const askAssistant = (body: AskRequest) => apiClient.post<AskResponse>(ENDPOINTS.assistant.ask, body);
