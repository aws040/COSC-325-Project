import { NavLink } from "react-router-dom";
import { ROUTES } from "@/Config/Routes";
import styles from "./PetTabs.module.css";

/** The tab row under a pet's name. The design also has an "Appointments" tab; add a NavLink
 *  for it here once that route exists. */
export function PetTabs({ petId }: { petId: number | string }) {
  return (
    <nav aria-label="Pet sections" className={styles.tabs}>
      <NavLink to={ROUTES.pet(petId)} end className={styles.tab}>
        Overview
      </NavLink>
      <NavLink to={ROUTES.petHistory(petId)} className={styles.tab}>
        Health History
      </NavLink>
      <NavLink to={ROUTES.petCareTasks(petId)} className={styles.tab}>
        Care tasks
      </NavLink>
    </nav>
  );
}
