import { Link } from "react-router-dom";
import { getButtonClassName } from "@/Components/UI/Button";
import { ROUTES } from "@/Config/Routes";
import { PET_CATEGORY_LABELS } from "@/Features/Pets/Types/Pet.types";
import type { Pet } from "@/Features/Pets/Types/Pet.types";
import { capitalizeName, describeAge, describeSex } from "@/Lib/Utils/PetFormat";
import styles from "./PatientCard.module.css";

/** One patient in the veterinarian's list. Shows what a vet checks first: allergies and medication. */
export function PatientCard({ pet }: { pet: Pet }) {
  const details = [pet.species, describeAge(pet.age), describeSex(pet.sex)].filter(Boolean);
  const displayName = capitalizeName(pet.name);

  return (
    <article className={styles.card}>
      {pet.photo_url ? (
        <img className={styles.photo} src={pet.photo_url} alt="" />
      ) : (
        <span className={styles.photoFallback} aria-hidden="true">
          {displayName.charAt(0)}
        </span>
      )}

      <div className={styles.body}>
        <div className={styles.nameRow}>
          <h2 className={styles.name}>{displayName}</h2>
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

      <div className={styles.actions}>
        <Link
          to={ROUTES.pet(pet.id)}
          className={getButtonClassName({ variant: "secondary", size: "sm" })}
          aria-label={`View ${displayName}'s overview`}
        >
          Overview
        </Link>
        <Link
          to={ROUTES.petHistory(pet.id)}
          className={getButtonClassName({ variant: "secondary", size: "sm" })}
          aria-label={`View ${displayName}'s health history`}
        >
          Health history
        </Link>
      </div>
    </article>
  );
}
