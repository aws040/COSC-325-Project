import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/Config/Routes";
import styles from "./PetTabs.module.css";

/** The tab row under a pet's name. */
export function PetTabs({
  petId,
  showAppointments = false,
}: {
  petId: number | string;
  showAppointments?: boolean;
}) {
  const location = useLocation();
  const [params] = useSearchParams();
  const petPath = ROUTES.pet(petId);
  const appointmentsSelected =
    location.pathname === petPath && params.get("tab") === "appointments";
  const overviewSelected = location.pathname === petPath && !appointmentsSelected;
  const historySelected = location.pathname === ROUTES.petHistory(petId);

  return (
    <nav aria-label="Pet sections" className={styles.tabs}>
      <Link
        to={petPath}
        className={styles.tab}
        aria-current={overviewSelected ? "page" : undefined}
      >
        Overview
      </Link>
      <Link
        to={ROUTES.petHistory(petId)}
        className={styles.tab}
        aria-current={historySelected ? "page" : undefined}
      >
        Health History
      </NavLink>
      <NavLink to={ROUTES.petCareTasks(petId)} className={styles.tab}>
        Care tasks
      </Link>
      {showAppointments && (
        <Link
          to={`${petPath}?tab=appointments`}
          className={styles.tab}
          aria-current={appointmentsSelected ? "page" : undefined}
        >
          Appointments
        </Link>
      )}
    </nav>
  );
}
