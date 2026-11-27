import { useCallback, useEffect, useState } from "react";
import { listNotifications } from "../Api/NotificationsApi";
import type { AppNotification } from "../Types/Notification.types";

export function useNotifications(userId: number, refreshKey: string) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refresh = useCallback(() => {
    setRefreshVersion((version) => version + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setNotifications([]);
    setUnreadCount(0);

    const refresh = () => {
      listNotifications(controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) {
            setNotifications(result.data);
            setUnreadCount(result.unread_count);
          }
        })
        .catch(() => undefined);
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };

    refresh();
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [userId, refreshKey, refreshVersion]);

  return { notifications, unreadCount, refresh };
}