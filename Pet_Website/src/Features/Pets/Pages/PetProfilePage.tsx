import { useEffect, useState } from "react";
import { ClipboardCheck, Info, Pencil } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/Components/Feedback/EmptyState";
import { usePageTitle } from "@/Components/Layout/PageShell";
import { Button } from "@/Components/UI/Button";
import { Badge, Card, CardHeading } from "@/Components/UI/Card";
import { ROUTES } from "@/Config/Routes";
import { AppointmentCard } from "@/Features/Appointments/Components/AppointmentCard/AppointmentCard";
import { useAppointments } from "@/Features/Appointments/Hooks/UseAppointments";
import { listHistory } from "@/Features/HealthHistory/Api/HistoryApi";
import {
  describeAuthor,
  formatEntryDate,
} from "@/Features/HealthHistory/HistoryFormat";
import type { HistoryEntry } from "@/Features/HealthHistory/Types/History.types";
import { CareTeamPage } from "@/Features/CareTeam/Pages/CareTeamPage";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";
import { capitalizeName, describeAge, describeSex } from "@/Lib/Utils/PetFormat";
import { PetPhoto } from "../Components/PetCard";
import { PetTabs } from "../Components/PetTabs";
import { PetForm } from "../Components/PetForm/PetForm";
import { usePet } from "../Hooks/UsePets";
import { PET_CATEGORY_LABELS } from "../Types/Pet.types";
import styles from "./PetsPage.module.css";

export default function PetProfilePage() {
  const { petId } = useParams();
  const id = Number(petId);
  if (!Number.isSafeInteger(id) || id <= 0)
    return (
      <EmptyState
        title="Pet not found"
        description="That link doesn’t point to a pet."
        action={<Link to={ROUTES.pets}>Back to My Pets</Link>}
      />
    );
  return <Profile key={id} id={id} />;
}

function HistoryPreview({ id, isVet }: { id: number; isVet?: boolean }) {
  const [entry, setEntry] = useState<HistoryEntry | null>(null);
  const [state, setState] = useState("loading");
  useEffect(() => {
    const controller = new AbortController();
    listHistory(id, { limit: 1 }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setEntry(result.data[0] ?? null);
          setState("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [id]);
  const author = entry ? describeAuthor(entry) : null;
  return (
    <Card>
      <CardHeading
        title="Health history preview"
        action={<Link to={ROUTES.petHistory(id)}>View history →</Link>}
      />
      {state === "loading" ? (
        <p role="status">Loading history…</p>
      ) : state === "error" ? (
        <p className={styles.muted}>
          Couldn’t load the preview. Open health history to try again.
        </p>
      ) : entry ? (
        <div className={styles.history}>
          <ClipboardCheck size={24} aria-hidden="true" />
          <div>
            <p>
              {entry.title} · {formatEntryDate(entry.entry_date)}
            </p>
            {entry.notes && <p className={styles.muted}>{entry.notes}</p>}
            <p className={styles.muted}>
              {author?.label}
              {author?.name && ` · ${author.name}`}
            </p>
          </div>
        </div>
      ) : (
        <p className={styles.muted}>
          No health history yet. Care records will appear here as they’re added.
        </p>
      )}
      {!isVet && (
        <p className={styles.hint}>
          Clinical records added by your veterinarian can only be changed by that
          veterinarian.
        </p>
      )}
    </Card>
  );
}

function Profile({ id }: { id: number }) {
  const { pet, setPet, error, isLoading, reload } = usePet(id);
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [appointmentPage, setAppointmentPage] = useState(1);
  const [appointmentTotal, setAppointmentTotal] = useState<number | null>(null);
  const appointmentLimit = 12;
  const {
    data: appointments,
    error: appointmentsError,
    isLoading: appointmentsLoading,
    reload: reloadAppointments,
  } = useAppointments({ pet_id: id, page: appointmentPage, limit: appointmentLimit });
  useEffect(() => {
    if (appointments) setAppointmentTotal(appointments.total);
  }, [appointments]);
  const editing = params.get("edit") === "1";
  const totalAppointments = appointments?.total ?? appointmentTotal ?? 0;
  const hasAppointments = totalAppointments > 0;
  const appointmentsTabActive =
    params.get("tab") === "appointments" && hasAppointments;
  const appointmentPages = Math.ceil(totalAppointments / appointmentLimit);
  // Determine if the current user is the assigned vet for this pet
  const isVet = user?.is_veterinarian === true && pet?.veterinarian?.id === user.id;
  usePageTitle(
    pet
      ? [
          "My Pets",
          capitalizeName(pet.name),
          ...(editing ? ["Edit profile"] : appointmentsTabActive ? ["Appointments"] : []),
        ]
      : null,
  );
  if (isLoading) return <p role="status">Loading your companion…</p>;
  if (error || !pet)
    return (
      <EmptyState
        title="Couldn’t open this pet"
        description={error?.message ?? "This pet could not be found."}
        action={<Button onClick={reload}>Try again</Button>}
      />
    );
  if (editing)
    return (
      <PetForm
        key={pet.id}
        initial={pet}
        onSaved={(saved) => {
          setPet(saved);
          setParams({});
        }}
        onCancel={() => setParams({})}
      />
    );
  const ownerFacts = [
    ["Species / common name", pet.species],
    ["Scientific name", pet.scientific_name],
    [
      `Date of birth${pet.date_of_birth_is_estimate ? " (estimated)" : ""}`,
      pet.date_of_birth && formatEntryDate(pet.date_of_birth),
    ],
    ["Breed / variety", pet.breed],
  ];
  const vetFacts = [
    ["Sex", describeSex(pet.sex)],
    [
      "Last reported weight",
      pet.weight_kg != null
        ? `${pet.weight_kg} kg${pet.weight_recorded_on ? ` · ${formatEntryDate(pet.weight_recorded_on)}` : ""}`
        : null,
    ],
    ["Microchip", pet.microchip_number],
  ];
  return (
    <div className={styles.page}>
      <header className={styles.petHeader}>
        <PetPhoto src={pet.photo_url} name={capitalizeName(pet.name)} />
        <div className={styles.petIdentity}>
          <div className={styles.nameRow}>
            <h1>{capitalizeName(pet.name)}</h1>
            <Badge>{PET_CATEGORY_LABELS[pet.category]}</Badge>
          </div>
          <p className={styles.subtitle}>
            {[pet.species, describeAge(pet.age), describeSex(pet.sex)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {pet.with_you_since && (
            <p className={styles.subtitle}>
              Part of your household since {formatEntryDate(pet.with_you_since)}
            </p>
          )}
        </div>
        <Button variant="secondary" onClick={() => setParams({ edit: "1" })}>
          <Pencil size={17} aria-hidden="true" />
          Edit profile
        </Button>
      </header>
      <PetTabs petId={id} showAppointments={hasAppointments} />
      {appointmentsTabActive ? (
        <section className={styles.stack} aria-labelledby="pet-appointments-heading">
          <header className={styles.toolbar}>
            <div>
              <h2 id="pet-appointments-heading">
                Appointments for {capitalizeName(pet.name)}
              </h2>
              {appointments && (
                <p>
                  {appointments.total} {appointments.total === 1 ? "appointment" : "appointments"}
                </p>
              )}
            </div>
          </header>
          {appointmentsLoading ? (
            <p role="status">Loading appointments…</p>
          ) : appointmentsError ? (
            <EmptyState
              title="Couldn’t load appointments"
              description={appointmentsError.message}
              action={<Button onClick={reloadAppointments}>Try again</Button>}
            />
          ) : appointments?.data.length ? (
            <ul className={styles.appointmentList}>
              {appointments.data.map((appointment) => (
                <li key={appointment.id}>
                  <AppointmentCard appointment={appointment} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No appointments found"
              description="Appointments for this pet will appear here."
            />
          )}
          {appointmentPages > 1 && (
            <nav className={styles.pager} aria-label="Pet appointment pages">
              <Button
                variant="secondary"
                disabled={appointmentPage <= 1}
                onClick={() => setAppointmentPage(appointmentPage - 1)}
              >
                Previous
              </Button>
              <span>
                Page {appointmentPage} of {appointmentPages}
              </span>
              <Button
                variant="secondary"
                disabled={appointmentPage >= appointmentPages}
                onClick={() => setAppointmentPage(appointmentPage + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </section>
      ) : (
      <div className={styles.columns}>
        <div className={styles.stack}>
          <Card>
            <CardHeading
              title="The basics"
              action={<Badge>Owner-managed</Badge>}
            />
            <dl className={styles.facts}>
              {ownerFacts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "Not added"}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardHeading
              title="Diet, habitat & handling"
              action={<Badge>Owner-managed</Badge>}
            />
            <p className={styles.careNotes}>
              {pet.diet || "No diet, habitat or handling notes added yet."}
            </p>
          </Card>
          <Card>
            <CardHeading
              title="Activity"
              action={<Badge>Owner-managed</Badge>}
            />
            <dl className={styles.facts}>
              <div>
                <dt>Activity level</dt>
                <dd>{pet.activity_level || "Not recorded"}</dd>
              </div>
              <div>
                <dt>Activity notes</dt>
                <dd>{pet.activity_notes || "Not recorded"}</dd>
              </div>
            </dl>
          </Card>
          <Card>
            <CardHeading
              title="Clinical information"
              action={<Badge>Veterinarian-managed</Badge>}
            />
            <dl className={styles.facts}>
              {vetFacts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "Not added"}</dd>
                </div>
              ))}
              <div>
                <dt>Current medication / supplements</dt>
                <dd>{pet.medications || "Not reported"}</dd>
              </div>
              <div>
                <dt>Known allergies / sensitivities</dt>
                <dd>{pet.allergies || "Not reported"}</dd>
              </div>
            </dl>
          </Card>
          <HistoryPreview id={id} isVet={isVet} />
        </div>
        <aside className={styles.stack}>
          {!isVet && pet.veterinarian && (
            <CareTeamPage
              vet={pet.veterinarian}
              petName={capitalizeName(pet.name)}
              petId={id}
            />
          )}
          {!isVet && !pet.veterinarian && (
            <Card tone="tint">
              <CardHeading title="A connection to care" />
              <p className={styles.muted}>
                {pet.veterinarian_name_other
                  ? `Veterinarian: ${pet.veterinarian_name_other}. Connect a registered veterinarian to share care records.`
                  : "Connect a veterinarian to give your care team access to this pet's health history."}
              </p>
              <Button
                variant="secondary"
                onClick={() => setParams({ edit: "1" })}
              >
                Edit care team
              </Button>
            </Card>
          )}
          {!isVet && (
            <p className={styles.hint}>
              <Info size={17} aria-hidden="true" />
              Care and vaccine needs vary by species. Your veterinarian will guide
              what's relevant for {capitalizeName(pet.name)}.
            </p>
          )}
        </aside>
      </div>
      )}
    </div>
  );
}
