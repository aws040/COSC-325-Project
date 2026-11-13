import type { Message } from "../../Types/Message.types";
import styles from "./MessageBubble.module.css";

export function MessageBubble({
  message,
  veterinarianName,
  preview = false,
}: {
  message: Message;
  veterinarianName: string;
  preview?: boolean;
}) {
  const outgoing = message.sender === "you";
  return (
    <div className={`${styles.message} ${outgoing ? styles.outgoing : ""}`}>
      <p className={styles.body}>{message.body}</p>
      <p className={styles.meta}>
        {outgoing ? "You" : veterinarianName} ·{" "}
        <time dateTime={message.sent_at}>
          {new Date(message.sent_at).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          })}
        </time>
        {outgoing && (preview ? " · Sample" : " · Sent")}
      </p>
    </div>
  );
}
