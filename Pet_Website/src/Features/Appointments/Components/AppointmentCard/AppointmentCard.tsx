import type { ReactNode } from "react";
import { ClipboardList } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Card } from "@/Components/UI/Card";
import { PetPhoto } from "@/Features/Pets/Components/PetCard";
import { ROUTES } from "@/Config/Routes";
import { VeterinarianIdentity } from "@/Features/CareTeam/Pages/CareTeamPage";
import { capitalizeName } from "@/Lib/Utils/PetFormat";
import type { Appointment } from "../../Types/Appointment.types";
import styles from "./AppointmentCard.module.css";

/** Actions are supplied by the consuming page so a card never renders a dead button. */
export function AppointmentCard({
  appointment: a,
  actions,
}: {
  appointment: Appointment;
  actions?: ReactNode;
}) {
  const date = new Date(a.starts_at);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: a.time_zone,
      ...options,
    }).format(date);
  const end = new Intl.DateTimeFormat("en-US", {
    timeZone: a.time_zone,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(a.ends_at));
  return (
    <Card>
      <div className={styles.row}>
        <time
          className={styles.date}
          dateTime={a.starts_at}
          aria-label={format({ dateStyle: "full" })}
        >
          <span>{format({ month: "short" })}</span>
          <strong>{format({ day: "numeric" })}</strong>
          <span>{format({ year: "numeric" })}</span>
        </time>
        <div className={styles.visit}>
          <h2>{a.title}</h2>
          <p>{format({ weekday: "long", month: "long", day: "numeric" })}</p>
          <p>
            {format({ hour: "numeric", minute: "2-digit" })}–{end}
          </p>
          <p>{a.location}</p>
        </div>
        <div className={styles.pet}>
          <Link to={ROUTES.pet(a.pet.id)} className={styles.petLink}>
            <PetPhoto
              src={a.pet.photo_url}
              name={capitalizeName(a.pet.name)}
              className={styles.photo}
            />
            <span>
              <span>{capitalizeName(a.pet.name)}</span>
              <span className={styles.muted}>{a.pet.breed || a.pet.species}</span>
            </span>
          </Link>
        </div>
        <VeterinarianIdentity vet={a.veterinarian} />
        <Badge
          tone={
            a.status === "pending" || a.status === "cancelled"
              ? "peach"
              : "sage"
          }
        >
          {a.status.charAt(0).toUpperCase() + a.status.slice(1)}
        </Badge>
      </div>
      {(a.notes || actions) && (
        <div className={styles.footer}>
          {a.notes && (
            <p>
              <ClipboardList size={17} aria-hidden="true" />
              {a.notes}
            </p>
          )}
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
      )}
    </Card>
  );
}
