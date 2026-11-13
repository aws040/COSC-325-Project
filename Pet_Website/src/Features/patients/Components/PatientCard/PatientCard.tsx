import { Link } from "react-router-dom";
import { getButtonClassName } from "@/components/ui/button";
import { ROUTES } from "@/Config/routes";
import { PET_CATEGORY_LABELS } from "@/Features/pets/types/pet.types";
import type { Pet } from "@/Features/pets/types/pet.types";
import { describeAge, describeSex } from "@/lib/utils/petFormat";
import styles from "./PatientCard.module.css";

/** One patient in the veterinarian's list. Shows what a vet checks first: allergies and medication. */
export function PatientCard({ pet }: { pet: Pet }) {
  const details = [pet.species, describeAge(pet.age), describeSex(pet.sex)].filter(Boolean);

  return (
    <article className={styles.card}>
      {pet.photo_url ? (
        <img className={styles.photo} src={pet.photo_url} alt="" />
      ) : (
        <span className={styles.photoFallback} aria-hidden="true">
          {pet.name.charAt(0).toUpperCase()}
        </span>
      )}

      <div className={styles.body}>
        <div className={styles.nameRow}>
          <h2 className={styles.name}>{pet.name}</h2>
          <span className={styles.pill}>{PET_CATEGORY_LABELS[pet.category]}</span>
        </div>
        <p className={styles.details}>{details.join(" · ")}</p>

        <dl className={styles.facts}>
          <div>
            <dt>Allergies</dt>
            <dd>{pet.allergies ?? "Not recorded"}</dd>
          </div>
          <div>
            <dt>Medication</dt>
            <dd>{pet.medications ?? "Not recorded"}</dd>
          </div>
        </dl>
      </div>

      <Link
        to={ROUTES.petHistory(pet.id)}
        className={getButtonClassName({ variant: "secondary", size: "sm" })}
        aria-label={`View ${pet.name}’s health history`}
      >
        Health history
      </Link>
    </article>
  );
}
