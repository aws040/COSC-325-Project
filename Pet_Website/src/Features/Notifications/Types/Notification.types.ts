export type NotificationType =
  | "message"
  | "appointment_request"
  | "appointment_reminder_24h"
  | "appointment_reminder_30m";

export interface AppNotification {
  id: number;
  type: NotificationType;
  pet_id: number;
  pet_name: string;
  sender_name: string;
  body: string;
  sent_at: string;
  conversation_id?: number | null;
  appointment_id?: number | null;
}

export interface NotificationPage {
  data: AppNotification[];
  unread_count: number;
}