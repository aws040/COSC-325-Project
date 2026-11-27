import { apiClient } from "@/Lib/Api/Clients";
import type { NotificationPage } from "../Types/Notification.types";

export const listNotifications = (signal?: AbortSignal) =>
  apiClient.get<NotificationPage>("/notifications", undefined, signal);

export const markNotificationRead = (notificationId: number) =>
  apiClient.post<void>(`/notifications/${notificationId}/read`);