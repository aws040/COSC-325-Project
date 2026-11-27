import {
  CalendarDays,
  LayoutGrid,
  MessagesSquare,
  PawPrint,
  Sparkles,
  Sprout,
  Stethoscope,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { SidebarFooter } from "@/Components/Layout/Footer";
import { FEATURES } from "@/Config/Constants";
import { ROUTES } from "@/Config/Routes";
import type { User } from "@/Features/Auth/Types/Auth.types";
import styles from "./Sidebar.module.css";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** true = only highlight on this exact URL (needed for "/") */
  end?: boolean;
  showsUnread?: boolean;
}

/** The sidebar links for this person. To add a page to the sidebar, add a line here. */
function navItemsFor(user: User): NavItem[] {
  return [
    { to: ROUTES.overview, label: "Overview", icon: LayoutGrid, end: true },
    { to: ROUTES.pets, label: "My Pets", icon: PawPrint },
    ...(user.is_veterinarian
      ? [{ to: ROUTES.patients, label: "My Patients", icon: Stethoscope }]
      : []),
    { to: ROUTES.appointments, label: "Appointments", icon: CalendarDays },
    {
      to: ROUTES.messages,
      label: "Messages",
      icon: MessagesSquare,
      showsUnread: true,
    },
    ...(FEATURES.assistant && !user.is_veterinarian
      ? [{ to: ROUTES.assistant, label: "Assistant", icon: Sparkles }]
      : []),
  ];
}

interface SidebarProps {
  user: User;
  unreadMessages?: number;
  /** Mobile only: whether the slide-out drawer is showing */
  open: boolean;
  onClose: () => void;
}

export function Sidebar({
  user,
  unreadMessages = 0,
  open,
  onClose,
}: SidebarProps) {
  return (
    <aside
      id="site-sidebar"
      className={`${styles.sidebar} ${open ? styles.open : ""}`}
      role={open ? "dialog" : undefined}
      aria-modal={open || undefined}
      aria-label={open ? "Navigation" : undefined}
    >
      <button
        className={styles.closeButton}
        type="button"
        onClick={onClose}
        aria-label="Close navigation"
      >
        <X size={22} aria-hidden="true" />
      </button>
      <Link
        to={ROUTES.overview}
        className={styles.brand}
        aria-label="Fern, go to Overview"
      >
        <Sprout size={28} strokeWidth={1.6} aria-hidden="true" />
        fern
      </Link>

      <p className={styles.sectionLabel} id="sidebar-section">
        Your care space
      </p>
      <nav aria-labelledby="sidebar-section">
        <ul className={styles.nav}>
          {navItemsFor(user).map(
            ({ to, label, icon: Icon, end, showsUnread }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={styles.link}>
                  <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
                  <span>{label}</span>
                  {showsUnread && unreadMessages > 0 ? (
                    <>
                      <span className={styles.badge} aria-hidden="true">
                        {unreadMessages}
                      </span>
                      <span className="visually-hidden">
                        , {unreadMessages} unread
                      </span>
                    </>
                  ) : null}
                </NavLink>
              </li>
            ),
          )}
        </ul>
      </nav>

      <SidebarFooter user={user} />
    </aside>
  );
}
