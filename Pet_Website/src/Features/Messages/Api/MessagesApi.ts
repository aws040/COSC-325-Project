import { apiClient } from "@/Lib/Api/Clients";
import type { Conversation, Message } from "@/Features/Messages/Types/Message.types";

export const listConversations = (signal?: AbortSignal) =>
  apiClient.get<{ data: Conversation[] }>("/conversations", undefined, signal);

export const sendMessage = (id: number, body: string) =>
  apiClient.post<Message>(`/conversations/${id}/messages`, { body });

export const markConversationRead = (id: number) =>
  apiClient.post<void>(`/conversations/${id}/read`);

export const getUnreadCount = (signal?: AbortSignal) =>
  apiClient.get<{ unread_count: number }>("/conversations/unread-count", undefined, signal);
