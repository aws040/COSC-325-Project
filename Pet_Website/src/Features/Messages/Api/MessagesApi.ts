import { apiClient } from "@/Lib/Api/Clients";
import type { Conversation, Message } from "@/Features/Messages/Types/Message.types";

export const listConversations = (signal?: AbortSignal) =>
  apiClient.get<{ data: Conversation[] }>("/conversations", undefined, signal);

export const createConversation = (petId: number) =>
  apiClient.post<Conversation>("/conversations", { pet_id: petId });

export const sendMessage = (id: number, body: string) =>
  apiClient.post<Message>(`/conversations/${id}/messages`, { body });

export const markConversationRead = (id: number) =>
  apiClient.post<void>(`/conversations/${id}/read`);

export const getUnreadCount = (signal?: AbortSignal) =>
  apiClient.get<{ unread_count: number }>("/conversations/unread-count", undefined, signal);

export const startConversation = (petId: number, initialMessage?: string) =>
  apiClient.post<{ id: number }>("/conversations", {
    pet_id: petId,
    initial_message: initialMessage,
  });

export interface EligiblePet {
  id: number;
  name: string;
  veterinarian_id: number | null;
  owner_id: number;
  owner_name?: string;
  role: "owner" | "veterinarian";
}

export const listEligiblePets = (signal?: AbortSignal) =>
  apiClient.get<EligiblePet[]>("/conversations/eligible-pets", undefined, signal);