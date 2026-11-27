import { useState } from "react";
import { ArrowUpRight, PawPrint } from "lucide-react";
import { Link } from "react-router-dom";
import { Card } from "@/Components/UI/Card";
import { ROUTES } from "@/Config/Routes";
import { capitalizeName, describeAge } from "@/Lib/Utils/PetFormat";
import { PET_CATEGORY_LABELS, type Pet } from "../../Types/Pet.types";
import styles from "./PetCard.module.css";

export function PetPhoto({
  src,
  name,
  className = "",
}: {
  src?: string | null;
  name: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return src && src !== failedSrc ? (
    <img
      className={`${styles.photo} ${className}`}
      src={src}
      alt={name}
      onError={() => setFailedSrc(src)}
    />
  ) : (
    <div
      className={`${styles.photo} ${styles.fallback} ${className}`}
      role="img"
      aria-label={`${name}, no photo added`}
    >
      <PawPrint size={38} strokeWidth={1.2} aria-hidden="true" />
    </div>
  );
}

export function PetCard({ pet }: { pet: Pet }) {
  const displayName = capitalizeName(pet.name);
  return (
    <Card className={styles.card}>
      <PetPhoto src={pet.photo_url} name={displayName} />
      <div className={styles.body}>
        <h2>{displayName}</h2>
        <p>
          {[PET_CATEGORY_LABELS[pet.category], pet.breed || pet.species].join(
            " · ",
          )}
        </p>
        <p className={styles.detail}>
          {[
            describeAge(pet.age),
            pet.with_you_since &&
              `With you since ${pet.with_you_since.slice(0, 4)}`,
          ]
            .filter(Boolean)
            .join(" · ") || "A member of your household"}
        </p>
        <Link
          className={styles.link}
          to={ROUTES.pet(pet.id)}
          aria-label={`View ${displayName}’s profile`}
        >
          View profile <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </Card>
  );
}
