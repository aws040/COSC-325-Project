import type { ReactNode } from "react";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  /** Optional button or link, e.g. "Add a pet" */
  action?: ReactNode;
}

/** A friendly "nothing here yet" card. Also used by the placeholder pages. */
export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <section className={styles.card}>
      {icon ? <div className={styles.icon}>{icon}</div> : null}
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </section>
  );
}
