import { MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, CardHeading } from "@/Components/UI/Card";
import { getButtonClassName } from "@/Components/UI/Button";
import type { VetBrief } from "@/Features/Pets/Types/Pet.types";
import { ROUTES } from "@/Config/Routes";
import { capitalizeName, formatVetName } from "@/Lib/Utils/PetFormat";
import styles from "./CareTeamPage.module.css";

export function VeterinarianIdentity({ vet }: { vet: VetBrief }) {
  return (
    <div className={styles.identity}>
      <span className={styles.avatar} aria-hidden="true">
        {capitalizeName(vet.first_name).charAt(0)}
        {capitalizeName(vet.last_name).charAt(0)}
      </span>
      <div>
        <p className={styles.name}>
          {formatVetName(vet.first_name, vet.last_name)}
        </p>
        <p className={styles.meta}>
          {[vet.specialty, vet.clinic_name].filter(Boolean).join(" · ") ||
            "Veterinarian"}
        </p>
      </div>
    </div>
  );
}

export function CareTeamPage({
  vet,
  petName,
  petId,
}: {
  vet: VetBrief;
  petName: string;
  petId: number;
}) {
  return (
    <Card tone="tint">
      <CardHeading title={`${petName}’s veterinarian`} />
      <VeterinarianIdentity vet={vet} />
      <p className={styles.note}>
        Connected to your household for {petName}’s care.
      </p>
      <Link
        className={getButtonClassName({ variant: "secondary" })}
        to={`${ROUTES.messages}?pet=${petId}`}
      >
        <MessageCircle size={17} aria-hidden="true" />
        Message vet
      </Link>
    </Card>
  );
}
