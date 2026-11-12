import { HeartHandshake } from "lucide-react";
import type { User } from "@/Features/auth/types/auth.types";
import styles from "./SidebarFooter.module.css";

/** Bottom of the sidebar: the tagline card and whose account this is (a household, or a vet). */
export function SidebarFooter({ user }: { user: User }) {
  return (
    <div className={styles.footer}>
      <div className={styles.card}>
        <HeartHandshake size={20} strokeWidth={1.6} aria-hidden="true" />
        <p className={styles.title}>Every kind of companion.</p>
        <p className={styles.text}>A little more connected. A little better cared for.</p>
      </div>
      <p className={styles.account}>
        {user.is_veterinarian ? `Dr. ${user.first_name} ${user.last_name}` : `${user.first_name}’s household`}
        <br />
        {user.is_veterinarian ? "Veterinarian account" : "Owner account"}
      </p>
    </div>
  );
}
