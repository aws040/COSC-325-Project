import type { Conversation } from "../../Types/Message.types";
import styles from "../../Pages/ConversationsPage.module.css";

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
}: {
  conversations: Conversation[];
  selectedId: number | null;
  onSelect: (conversation: Conversation) => void;
}) {
  return (
    <ul className={styles.conversationList}>
      {conversations.map((c) => {
        const last = c.messages[c.messages.length - 1];
        return (
          <li key={c.id}>
            <button
              type="button"
              className={styles.conversationButton}
              aria-current={c.id === selectedId ? "true" : undefined}
              onClick={() => onSelect(c)}
            >
              <span className={styles.conversationName}>
                Dr. {c.veterinarian.first_name} {c.veterinarian.last_name}
                {c.unread_count > 0 && (
                  <span
                    className={styles.unreadDot}
                    aria-label={`${c.unread_count} unread`}
                  />
                )}
              </span>
              <span className={styles.about}>About {c.pet.name}</span>
              <span className={styles.snippet}>
                {last?.body ?? "Start a conversation with your care team."}
              </span>
              {last && (
                <time className={styles.timestamp} dateTime={last.sent_at}>
                  {new Date(last.sent_at).toLocaleDateString([], {
                    month: "short",
                    day: "numeric",
                  })}
                </time>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
