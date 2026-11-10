import { useEffect, useMemo, useState } from "react";
import { Outlet, ScrollRestoration, useLocation, useMatches } from "react-router-dom";
// @ts-ignore
import { Header } from "@/Components/layout/header";
// @ts-ignore
import { Sidebar } from "@/Components/layout/sidebar";
import type { RouteHandle } from "@/Config/routes";
import type { User } from "@/Features/auth/types/auth.types";
import styles from "./PageShell.module.css";
// @ts-ignore
import { PageShellContext } from "./PageShellContext";

interface PageShellProps {
  user: User;
  onLogout: () => void;
  /** Number shown on the Messages link. TODO: feed from the messages feature. */
  unreadMessages?: number;
  hasNotifications?: boolean;
}

/**
 * The frame around every logged-in page: sidebar on the left, header on top, and the
 * current page rendered in the middle (<Outlet />).
 */
export function PageShell({
  user,
  onLogout,
  unreadMessages = 0,
  hasNotifications = false,
}: PageShellProps) {
  const [navOpen, setNavOpen] = useState(false);
  const [crumbOverride, setCrumbOverride] = useState<string[] | null>(null);
  const { pathname } = useLocation();
  const matches = useMatches();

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

  // Escape closes the mobile drawer.
  useEffect(() => {
    if (!navOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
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
        <Sidebar user={user} unreadMessages={unreadMessages} open={navOpen} />
        {navOpen ? (
          <div className={styles.scrim} onClick={() => setNavOpen(false)} aria-hidden="true" />
        ) : null}

        <div className={styles.main}>
          <Header
            crumbs={crumbs}
            user={user}
            onLogout={onLogout}
            onMenuClick={() => setNavOpen(true)}
            navOpen={navOpen}
            hasNotifications={hasNotifications}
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
