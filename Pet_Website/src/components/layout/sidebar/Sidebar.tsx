import { CalendarDays, LayoutGrid, MessagesSquare, PawPrint, Sprout } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
// @ts-ignore
import { SidebarFooter } from "@/Components/layout/footer";
import { ROUTES } from "@/Config/routes";
import type { User } from "@/Features/auth/types/auth.types";
import styles from "./Sidebar.module.css";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** true = only highlight on this exact URL (needed for "/") */
  end?: boolean;
  showsUnread?: boolean;
}

/** To add a page to the sidebar, add a line here. */
const NAV_ITEMS: NavItem[] = [
  { to: ROUTES.overview, label: "Overview", icon: LayoutGrid, end: true },
  { to: ROUTES.pets, label: "My Pets", icon: PawPrint },
  { to: ROUTES.appointments, label: "Appointments", icon: CalendarDays },
  { to: ROUTES.messages, label: "Messages", icon: MessagesSquare, showsUnread: true },
];

interface SidebarProps {
  user: User;
  unreadMessages?: number;
  /** Mobile only: whether the slide-out drawer is showing */
  open: boolean;
}

export function Sidebar({ user, unreadMessages = 0, open }: SidebarProps) {
  return (
    <aside id="site-sidebar" className={`${styles.sidebar} ${open ? styles.open : ""}`}>
      <Link to={ROUTES.overview} className={styles.brand} aria-label="Fern, go to Overview">
        <Sprout size={28} strokeWidth={1.6} aria-hidden="true" />
        fern
      </Link>

      <p className={styles.sectionLabel} id="sidebar-section">
        Your care space
      </p>
      <nav aria-labelledby="sidebar-section">
        <ul className={styles.nav}>
          {NAV_ITEMS.map(({ to, label, icon: Icon, end, showsUnread }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={styles.link}>
                <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                <span>{label}</span>
                {showsUnread && unreadMessages > 0 ? (
                  <>
                    <span className={styles.badge} aria-hidden="true">
                      {unreadMessages}
                    </span>
                    <span className="visually-hidden">, {unreadMessages} unread</span>
                  </>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <SidebarFooter user={user} />
    </aside>
  );
}
