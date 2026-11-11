import { Info, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/Components/feedback/emptystate";
import { usePageTitle } from "@/Components/layout/pageshell";
import { ROUTES } from "@/Config/routes";
import { HistoryEntryForm } from "@/Features/health-history/components/HistoryEntryForm";
import { HistoryEntryTile } from "@/Features/health-history/components/HistoryEntryTile";
import buttons from "@/Features/health-history/components/historyButtons.module.css";
import { describeAge, describeError } from "@/Features/health-history/historyFormat";
import { useHistory } from "@/Features/health-history/hooks/useHistory";
import { usePetSummary } from "@/Features/health-history/hooks/usePetSummary";
import { ENTRY_TYPES, ENTRY_TYPE_LABELS } from "@/Features/health-history/types/history.types";
import type {
  EntryType,
  HistoryCreate,
  HistoryEntry,
} from "@/Features/health-history/types/history.types";
import { PetTabs } from "@/Features/pets/components/PetTabs";
import { PET_CATEGORY_LABELS } from "@/Features/pets/types/pet.types";
import type { Pet } from "@/Features/pets/types/pet.types";
import styles from "./HealthHistoryPage.module.css";

const PAGE_SIZE = 10;

type Editor = { mode: "add" } | { mode: "edit"; entry: HistoryEntry } | null;

/** /pets/:petId/history. Checks the URL, then hands over to HistoryView. */
export default function HealthHistoryPage() {
  const { petId: petIdParam } = useParams<{ petId: string }>();
  const petId = Number(petIdParam);

  if (!Number.isInteger(petId) || petId <= 0) {
    return (
      <EmptyState
        title="Pet not found"
        description="That link doesn’t point to a pet."
        action={<Link to={ROUTES.pets}>Back to My Pets</Link>}
      />
    );
  }
  return <HistoryView petId={petId} />;
}

function PetHeader({ pet }: { pet: Pet }) {
  const details = [
    pet.species,
    describeAge(pet.age),
    pet.sex !== "unknown" ? pet.sex.charAt(0).toUpperCase() + pet.sex.slice(1) : null,
  ].filter(Boolean);

  return (
    <header className={styles.petHeader}>
      {pet.photo_url ? (
        <img className={styles.photo} src={pet.photo_url} alt="" />
      ) : (
        <span className={styles.photoFallback} aria-hidden="true">
          {pet.name.charAt(0).toUpperCase()}
        </span>
      )}
      <div>
        <div className={styles.nameRow}>
          <h1 className={styles.petName}>{pet.name}</h1>
          <span className={styles.pill}>{PET_CATEGORY_LABELS[pet.category]}</span>
        </div>
        <p className={styles.petDetails}>{details.join(" · ")}</p>
      </div>
    </header>
  );
}

function HistoryView({ petId }: { petId: number }) {
  const { pet, error: petError, isLoading: petLoading } = usePetSummary(petId);

  const [filter, setFilter] = useState<EntryType | "all">("all");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Editor>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, error, reload, createEntry, updateEntry, removeEntry } = useHistory({
    petId,
    entryType: filter === "all" ? undefined : filter,
    page,
    limit: PAGE_SIZE,
  });

  usePageTitle(pet ? ["My Pets", pet.name, "Health History"] : null);

  const entries = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // If the last entry on a page was deleted, step back a page.
  useEffect(() => {
    if (data && data.data.length === 0 && page > 1) setPage(page - 1);
  }, [data, page]);

  async function handleSave(values: HistoryCreate) {
    if (editor?.mode === "edit") {
      await updateEntry(editor.entry.id, values);
    } else {
      await createEntry(values);
      setPage(1); // new entries show up at the top of the newest-first list
    }
    setActionError(null);
    setEditor(null);
  }

  async function handleDelete(entry: HistoryEntry) {
    try {
      await removeEntry(entry.id);
      setActionError(null);
    } catch (err) {
      setActionError(describeError(err));
    }
  }

  function changeFilter(value: EntryType | "all") {
    setFilter(value);
    setPage(1);
  }

  // ---- the pet itself couldn't be loaded: nothing else on the page makes sense
  if (petError) {
    return (
      <EmptyState
        title="Couldn’t open this pet"
        description={describeError(petError)}
        action={<Link to={ROUTES.pets}>Back to My Pets</Link>}
      />
    );
  }

  const isEmpty = !isLoading && !error && total === 0;

  return (
    <div className={styles.page}>
      {pet ? <PetHeader pet={pet} /> : petLoading ? <p role="status">Loading…</p> : null}
      <PetTabs petId={petId} />

      <section aria-labelledby="history-heading" className={styles.section}>
        <div className={styles.toolbar}>
          <h2 id="history-heading" className={styles.sectionTitle}>
            Health history
          </h2>
          <div className={styles.toolbarControls}>
            <label className="visually-hidden" htmlFor="history-filter">
              Filter by type
            </label>
            <select
              id="history-filter"
              className={styles.filter}
              value={filter}
              onChange={(e) => changeFilter(e.target.value as EntryType | "all")}
            >
              <option value="all">All entries</option>
              {ENTRY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ENTRY_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`${buttons.button} ${buttons.primary}`}
              onClick={() => setEditor({ mode: "add" })}
              disabled={editor?.mode === "add"}
            >
              <Plus size={16} strokeWidth={2} aria-hidden="true" />
              Add entry
            </button>
          </div>
        </div>

        <p className={styles.notice}>
          <Info size={16} strokeWidth={1.8} aria-hidden="true" />
          Clinical records added by a veterinarian can only be changed by that veterinarian.
        </p>

        {actionError ? (
          <p className={styles.banner} role="alert">
            {actionError}
          </p>
        ) : null}
        {error && data ? (
          <p className={styles.banner} role="alert">
            {describeError(error)}
          </p>
        ) : null}

        {editor?.mode === "add" ? (
          <HistoryEntryForm onSubmit={handleSave} onCancel={() => setEditor(null)} />
        ) : null}

        {isLoading && !data ? <p role="status">Loading history…</p> : null}

        {error && !data ? (
          <EmptyState
            title="Couldn’t load the history"
            description={describeError(error)}
            action={
              <button type="button" className={`${buttons.button} ${buttons.secondary}`} onClick={reload}>
                Try again
              </button>
            }
          />
        ) : null}

        {isEmpty ? (
          <EmptyState
            title={filter === "all" ? "No history yet" : "No entries of this type"}
            description={
              filter === "all"
                ? "Vaccinations, checkups, medications and other care will appear here."
                : "Try a different filter, or add an entry."
            }
            action={
              editor?.mode === "add" ? undefined : (
                <button
                  type="button"
                  className={`${buttons.button} ${buttons.primary}`}
                  onClick={() => setEditor({ mode: "add" })}
                >
                  Add an entry
                </button>
              )
            }
          />
        ) : null}

        {entries.length > 0 ? (
          <ul className={styles.list}>
            {entries.map((entry) => (
              <li key={entry.id}>
                {editor?.mode === "edit" && editor.entry.id === entry.id ? (
                  <HistoryEntryForm
                    initial={entry}
                    onSubmit={handleSave}
                    onCancel={() => setEditor(null)}
                  />
                ) : (
                  <HistoryEntryTile
                    entry={entry}
                    onEdit={(e) => setEditor({ mode: "edit", entry: e })}
                    onDelete={handleDelete}
                  />
                )}
              </li>
            ))}
          </ul>
        ) : null}

        {totalPages > 1 ? (
          <nav className={styles.pager} aria-label="History pages">
            <button
              type="button"
              className={`${buttons.button} ${buttons.secondary}`}
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              Previous
            </button>
            <span className={styles.pageInfo}>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className={`${buttons.button} ${buttons.secondary}`}
              onClick={() => setPage(page + 1)}
              disabled={page >= totalPages}
            >
              Next
            </button>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
