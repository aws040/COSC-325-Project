import { Bell, ChevronDown, LogOut, Menu } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { User } from "@/Features/auth/types/auth.types";
import styles from "./Header.module.css";
import { getFullName, getInitials } from "./userDisplay";

interface HeaderProps {
  /** Page trail, e.g. ["My Pets", "Juniper"] */
  crumbs: string[];
  user: User;
  onLogout: () => void;
  /** Mobile only: opens the sidebar drawer */
  onMenuClick: () => void;
  navOpen: boolean;
  hasNotifications?: boolean;
}

export function Header({
  crumbs,
  user,
  onLogout,
  onMenuClick,
  navOpen,
  hasNotifications = false,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the account menu when clicking elsewhere or pressing Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuButton}
          onClick={onMenuClick}
          aria-label="Open navigation"
          aria-controls="site-sidebar"
          aria-expanded={navOpen}
        >
          <Menu size={20} strokeWidth={1.6} aria-hidden="true" />
        </button>

        <nav aria-label="Breadcrumb">
          <ol className={styles.crumbs}>
            {crumbs.map((crumb, i) => (
              <li key={`${i}-${crumb}`} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                {crumb}
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className={styles.right}>
        {/* TODO: wire up when notifications exist. */}
        <button
          type="button"
          className={styles.iconButton}
          aria-label={hasNotifications ? "Notifications (new)" : "Notifications"}
        >
          <Bell size={20} strokeWidth={1.6} aria-hidden="true" />
          {hasNotifications ? <span className={styles.dot} aria-hidden="true" /> : null}
        </button>

        <span className={styles.divider} aria-hidden="true" />

        <div className={styles.account} ref={menuRef}>
          <button
            type="button"
            className={styles.accountButton}
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="account-menu"
            aria-label="Account menu"
          >
            <span className={styles.avatar} aria-hidden="true">
              {getInitials(user)}
            </span>
            <span className={styles.userName}>{getFullName(user)}</span>
            <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
          </button>

          {menuOpen ? (
            <div id="account-menu" className={styles.popover}>
              <p className={styles.popoverEmail}>{user.email}</p>
              <button
                type="button"
                className={styles.popoverItem}
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
              >
                <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
