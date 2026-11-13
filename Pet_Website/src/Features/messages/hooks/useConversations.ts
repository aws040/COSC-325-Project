import { useCallback, useEffect, useState } from "react";
import { ApiError } from "@/lib/api/clients";
import {
  listConversations,
  markConversationRead,
  sendMessage,
} from "../api/messagesApi";
import type { Conversation } from "../types/message.types";

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [status, setStatus] = useState<
    "loading" | "ready" | "unavailable" | "error"
  >("loading");
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setError("");
    listConversations(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setConversations(result.data);
          setStatus("ready");
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus(
          err instanceof ApiError && [404, 501, 503].includes(err.status)
            ? "unavailable"
            : "error",
        );
        setError(
          err instanceof Error ? err.message : "Couldn’t load conversations.",
        );
      });
    return () => controller.abort();
  }, [revision]);
  async function send(id: number, body: string) {
    const message = await sendMessage(id, body);
    setConversations((items) =>
      items.map((c) =>
        c.id === id ? { ...c, messages: [...c.messages, message] } : c,
      ),
    );
  }
  const markRead = useCallback(async (id: number) => {
    await markConversationRead(id);
    setConversations((items) =>
      items.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c)),
    );
  }, []);
  return { conversations, status, error, reload, send, markRead };
}
