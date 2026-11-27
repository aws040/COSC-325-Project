import { useEffect, useMemo, useRef, useState } from "react";
import {
  Outlet,
  ScrollRestoration,
  useLocation,
  useMatches,
} from "react-router-dom";
import { Header } from "@/Components/Layout/Header";
import { Sidebar } from "@/Components/Layout/Sidebar";
import type { RouteHandle } from "@/Config/Routes";
import type { User } from "@/Features/Auth/Types/Auth.types";
import { markConversationRead } from "@/Features/Messages/Api/MessagesApi";
import { markNotificationRead } from "@/Features/Notifications/Api/NotificationsApi";
import { useNotifications } from "@/Features/Notifications/Hooks/UseNotifications";
import type { AppNotification } from "@/Features/Notifications/Types/Notification.types";
import styles from "./PageShell.module.css";
import { PageShellContext } from "./PageShellContext";

interface PageShellProps {
  user: User;
  onLogout: () => void;
  /** Number shown on the Messages link. TODO: feed from the messages feature. */
  unreadMessages?: number;
}

/**
 * The frame around every logged-in page: sidebar on the left, header on top, and the
 * current page rendered in the middle (<Outlet />).
 */
export function PageShell({
  user,
  onLogout,
  unreadMessages = 0,
}: PageShellProps) {
  const [navOpen, setNavOpen] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);
  const [crumbOverride, setCrumbOverride] = useState<string[] | null>(null);
  const location = useLocation();
  const { pathname } = location;
  const matches = useMatches();
  const { notifications, unreadCount, refresh: refreshNotifications } =
    useNotifications(user.id, location.key);

  function handleNotificationSelected(notification: AppNotification) {
    const markRead = notification.type === "message"
      ? notification.conversation_id
        ? markConversationRead(notification.conversation_id)
        : Promise.resolve()
      : markNotificationRead(notification.id);
    markRead
      .catch(() => undefined)
      .finally(refreshNotifications);
  }

  // Default breadcrumb: the `crumb` labels from the matched routes (see src/Routes.tsx).
  const routeCrumbs = matches
    .map((m) => (m.handle as RouteHandle | undefined)?.crumb)
    .filter((c): c is string => typeof c === "string");
  const crumbs = crumbOverride ?? routeCrumbs;
  const titleKey = crumbs.join(" / ");

  const shellContext = useMemo(() => ({ setCrumbs: setCrumbOverride }), []);

  // Close the mobile drawer after navigating.
  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  // Keep keyboard focus in the mobile drawer and restore it on close.
  useEffect(() => {
    if (!navOpen) return;
    const sidebar = document.getElementById("site-sidebar");
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const main = mainRef.current;
    if (main) main.inert = true;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(
        sidebar?.querySelectorAll<HTMLElement>(
          "a[href], button:not(:disabled)",
        ) ?? [],
      ).filter((el) => el.getClientRects().length > 0);
    focusable()[0]?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
      if (e.key === "Tab") {
        const elements = focusable();
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    const media = window.matchMedia("(min-width: 861px)");
    const closeOnDesktop = () => {
      if (media.matches) setNavOpen(false);
    };
    media.addEventListener("change", closeOnDesktop);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      media.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = previousOverflow;
      if (main) main.inert = false;
      previousFocus?.focus();
    };
  }, [navOpen]);

  useEffect(() => {
    document.title = titleKey ? `${titleKey} · Fern` : "Fern";
  }, [titleKey]);

  return (
    <PageShellContext.Provider value={shellContext}>
      <a className={styles.skipLink} href="#main-content">
        Skip to content
      </a>

      <div className={styles.shell}>
        <Sidebar
          user={user}
          unreadMessages={unreadMessages}
          open={navOpen}
          onClose={() => setNavOpen(false)}
        />
        {navOpen ? (
          <div
            className={styles.scrim}
            onClick={() => setNavOpen(false)}
            aria-hidden="true"
          />
        ) : null}

        <div className={styles.main} ref={mainRef}>
          <Header
            crumbs={crumbs}
            user={user}
            onLogout={onLogout}
            onMenuClick={() => setNavOpen(true)}
            navOpen={navOpen}
            notifications={notifications}
            unreadNotificationCount={unreadCount}
            onNotificationSelected={handleNotificationSelected}
          />
          <main id="main-content" className={styles.content} tabIndex={-1}>
            <div className={styles.container}>
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      <ScrollRestoration />
    </PageShellContext.Provider>
  );
}
