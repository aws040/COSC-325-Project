import type { ReactNode } from "react";
import { ClipboardList } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { PetPhoto } from "@/Features/pets/components/PetCard";
import { VeterinarianIdentity } from "@/Features/care-team/components/VeterinarianCard/VeterinarianCard";
import type { Appointment } from "../../types/appointment.types";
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
          <PetPhoto
            src={a.pet.photo_url}
            name={a.pet.name}
            className={styles.photo}
          />
          <div>
            <p>{a.pet.name}</p>
            <p className={styles.muted}>{a.pet.breed || a.pet.species}</p>
          </div>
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
