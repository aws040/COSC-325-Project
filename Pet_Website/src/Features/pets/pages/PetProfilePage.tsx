import { useEffect, useState } from "react";
import { ClipboardCheck, Info, Pencil } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { EmptyState } from "@/components/feedback/emptystate";
import { usePageTitle } from "@/components/layout/pageshell";
import { Button, getButtonClassName } from "@/components/ui/button";
import { Badge, Card, CardHeading } from "@/components/ui/card";
import { ROUTES } from "@/Config/routes";
import { listHistory } from "@/Features/health-history/api/historyApi";
import {
  describeAuthor,
  formatEntryDate,
} from "@/Features/health-history/historyFormat";
import type { HistoryEntry } from "@/Features/health-history/types/history.types";
import { VeterinarianCard } from "@/Features/care-team/components/VeterinarianCard/VeterinarianCard";
import { describeAge, describeSex } from "@/lib/utils/petFormat";
import { PetPhoto } from "../components/PetCard";
import { PetTabs } from "../components/PetTabs";
import { PetForm } from "../components/PetForm/PetForm";
import { usePet } from "../hooks/usePets";
import { PET_CATEGORY_LABELS } from "../types/pet.types";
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

function HistoryPreview({ id }: { id: number }) {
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
      <p className={styles.hint}>
        Clinical records added by your veterinarian can only be changed by that
        veterinarian.
      </p>
    </Card>
  );
}

function Profile({ id }: { id: number }) {
  const { pet, setPet, error, isLoading, reload } = usePet(id);
  const [params, setParams] = useSearchParams();
  const editing = params.get("edit") === "1";
  usePageTitle(
    pet ? ["My Pets", pet.name, ...(editing ? ["Edit profile"] : [])] : null,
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
  const facts = [
    ["Species / common name", pet.species],
    ["Scientific name", pet.scientific_name],
    [
      `Date of birth${pet.date_of_birth_is_estimate ? " (estimated)" : ""}`,
      pet.date_of_birth && formatEntryDate(pet.date_of_birth),
    ],
    ["Sex", describeSex(pet.sex)],
    ["Breed / variety", pet.breed],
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
        <PetPhoto src={pet.photo_url} name={pet.name} />
        <div className={styles.petIdentity}>
          <div className={styles.nameRow}>
            <h1>{pet.name}</h1>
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
      <PetTabs petId={id} />
      <div className={styles.columns}>
        <div className={styles.stack}>
          <Card>
            <CardHeading
              title="The basics"
              action={<Badge>Owner-entered</Badge>}
            />
            <dl className={styles.facts}>
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "Not added"}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardHeading
              title="Everyday care"
              action={<Badge>Owner-entered</Badge>}
            />
            <p className={styles.careNotes}>
              {pet.diet || "No diet, habitat or handling notes added yet."}
            </p>
            <dl className={styles.facts}>
              <div>
                <dt>Current medication / supplements</dt>
                <dd>{pet.medications || "Not reported"}</dd>
              </div>
              <div>
                <dt>Known allergies / sensitivities</dt>
                <dd>{pet.allergies || "Not reported"}</dd>
              </div>
              {pet.activity_level && (
                <div>
                  <dt>Activity level</dt>
                  <dd>{pet.activity_level}</dd>
                </div>
              )}
              {pet.activity_notes && (
                <div>
                  <dt>Activity notes</dt>
                  <dd>{pet.activity_notes}</dd>
                </div>
              )}
            </dl>
          </Card>
          <HistoryPreview id={id} />
        </div>
        <aside className={styles.stack}>
          {pet.veterinarian ? (
            <VeterinarianCard
              vet={pet.veterinarian}
              petName={pet.name}
              petId={id}
            />
          ) : (
            <Card tone="tint">
              <CardHeading title="A connection to care" />
              <p className={styles.muted}>
                {pet.veterinarian_name_other
                  ? `Veterinarian: ${pet.veterinarian_name_other}. Connect a registered veterinarian to share care records.`
                  : "Connect a veterinarian to give your care team access to this pet’s health history."}
              </p>
              <Button
                variant="secondary"
                onClick={() => setParams({ edit: "1" })}
              >
                Edit care team
              </Button>
            </Card>
          )}
          <Card>
            <CardHeading title="Care, in one place" />
            <p className={styles.muted}>
              Keep track of visits and plan your next check-in with your care
              team.
            </p>
            <Link
              className={getButtonClassName({ variant: "ghost" })}
              to={ROUTES.appointments}
            >
              View appointments →
            </Link>
          </Card>
          <p className={styles.hint}>
            <Info size={17} aria-hidden="true" />
            Care and vaccine needs vary by species. Your veterinarian will guide
            what’s relevant for {pet.name}.
          </p>
        </aside>
      </div>
    </div>
  );
}
