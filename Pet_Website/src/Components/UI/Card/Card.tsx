import type { HTMLAttributes, ReactNode } from "react";
import styles from "./Card.module.css";

export function Card({
  children,
  className = "",
  tone = "default",
  ...props
}: HTMLAttributes<HTMLElement> & { tone?: "default" | "tint" }) {
  return (
    <section
      className={`${styles.card} ${tone === "tint" ? styles.tint : ""} ${className}`}
      {...props}
    >
      {children}
    </section>
  );
}

export function CardHeading({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className={styles.heading}>
      <h2>{title}</h2>
      {action}
    </div>
  );
}

export function Badge({
  children,
  tone = "sage",
}: {
  children: ReactNode;
  tone?: "sage" | "peach";
}) {
  return (
    <span className={`${styles.badge} ${tone === "peach" ? styles.peach : ""}`}>
      {children}
    </span>
  );
}
