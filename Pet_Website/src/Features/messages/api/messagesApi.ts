import { apiClient } from "@/Lib/Api/Clients";
import type { Conversation, Message } from "@/Features/Messages/Types/Message.types";

// Proposed integration contract; the current Python backend does not expose these routes.
// The page treats 404/501/503 as unavailable and never reports a draft as delivered.
export const listConversations = (signal?: AbortSignal) =>
  apiClient.get<{ data: Conversation[] }>("/conversations", undefined, signal);
export const sendMessage = (id: number, body: string) =>
  apiClient.post<Message>(`/conversations/${id}/messages`, { body });
export const markConversationRead = (id: number) =>
  apiClient.post<void>(`/conversations/${id}/read`);
