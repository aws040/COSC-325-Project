import { Bell, ChevronDown, LogOut, Menu } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ROUTES } from "@/Config/Routes";
import type { User } from "@/Features/Auth/Types/Auth.types";
import type { AppNotification } from "@/Features/Notifications/Types/Notification.types";
import styles from "./Header.module.css";
import { getFullName, getInitials } from "./UserDisplay";

interface HeaderProps {
  /** Page trail, e.g. ["My Pets", "Juniper"] */
  crumbs: string[];
  user: User;
  onLogout: () => void;
  /** Mobile only: opens the sidebar drawer */
  onMenuClick: () => void;
  navOpen: boolean;
  notifications: AppNotification[];
  unreadNotificationCount: number;
  onNotificationSelected: (notification: AppNotification) => void;
}

export function Header({
  crumbs,
  user,
  onLogout,
  onMenuClick,
  navOpen,
  notifications,
  unreadNotificationCount,
  onNotificationSelected,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  // Close either popover when clicking elsewhere or pressing Escape.
  useEffect(() => {
    if (!menuOpen && !notificationsOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
      if (!notificationsRef.current?.contains(e.target as Node))
        setNotificationsOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setNotificationsOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, notificationsOpen]);

  const notificationLabel = unreadNotificationCount
    ? `Notifications (${unreadNotificationCount} unread ${unreadNotificationCount === 1 ? "alert" : "alerts"})`
    : "Notifications";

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
        <div className={styles.notifications} ref={notificationsRef}>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => {
              setNotificationsOpen((open) => !open);
              setMenuOpen(false);
            }}
            aria-label={notificationLabel}
            aria-expanded={notificationsOpen}
            aria-controls="notifications-menu"
          >
            <Bell size={20} strokeWidth={1.6} aria-hidden="true" />
            {unreadNotificationCount > 0 ? (
              <span className={styles.countBadge} aria-hidden="true">
                {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
              </span>
            ) : null}
          </button>

          {notificationsOpen ? (
            <div
              id="notifications-menu"
              className={styles.notificationsPopover}
              role="region"
              aria-label="Notifications"
            >
              <div className={styles.notificationsHeading}>
                <h2>Notifications</h2>
                <p>
                  {unreadNotificationCount > 0
                    ? `${unreadNotificationCount} unread ${unreadNotificationCount === 1 ? "alert" : "alerts"}`
                    : "You’re all caught up."}
                </p>
              </div>
              {notifications.length > 0 ? (
                <ul className={styles.notificationList}>
                  {notifications.map((notification) => {
                    const isMessage = notification.type === "message";
                    const href = isMessage
                      ? `${ROUTES.messages}?pet=${notification.pet_id}&notification=${notification.id}`
                      : ROUTES.appointments;
                    return (
                      <li key={`${notification.type}-${notification.id}`}>
                        <Link
                          to={href}
                          className={styles.notificationItem}
                          onClick={() => {
                            setNotificationsOpen(false);
                            onNotificationSelected(notification);
                          }}
                        >
                          <strong>
                            {notification.sender_name} · {notification.pet_name}
                          </strong>
                          <span className={styles.notificationBody}>
                            {notification.body}
                          </span>
                          <time dateTime={notification.sent_at}>
                            {new Date(notification.sent_at).toLocaleString([], {
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </time>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className={styles.emptyNotifications}>
                  New messages and appointment updates will show up here.
                </p>
              )}
            </div>
          ) : null}
        </div>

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
