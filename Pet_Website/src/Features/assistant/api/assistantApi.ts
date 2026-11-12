import { apiClient } from "@/Lib/api/clients";
import { ENDPOINTS } from "@/Lib/api/endpoints";
import type {
  AskRequest,
  AskResponse,
  AssistantStatus,
} from "@/Features/assistant/types/assistant.types";

export const getAssistantStatus = (signal?: AbortSignal) =>
  apiClient.get<AssistantStatus>(ENDPOINTS.assistant.status, undefined, signal);

/** Answers 503 (ApiError code "ASSISTANT_UNAVAILABLE") until the backend has an AI provider. */
export const askAssistant = (body: AskRequest) => apiClient.post<AskResponse>(ENDPOINTS.assistant.ask, body);
