import { ClipboardCheck, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState } from "@/Components/Feedback/EmptyState";
import { usePageTitle } from "@/Components/Layout/PageShell";
import { Button } from "@/Components/UI/Button";
import { Badge } from "@/Components/UI/Card";
import { ROUTES } from "@/Config/Routes";
import { PetPhoto } from "@/Features/Pets/Components/PetCard";
import { PetTabs } from "@/Features/Pets/Components/PetTabs";
import { usePet } from "@/Features/Pets/Hooks/UsePets";
import { PET_CATEGORY_LABELS } from "@/Features/Pets/Types/Pet.types";
import { describeAge, describeSex } from "@/Lib/Utils/PetFormat";
import { CareTaskForm } from "../../Components/CareTaskForm";
import { CareTaskTile } from "../../Components/CareTaskTile";
import { useCareTasks } from "../../Hooks/UseCareTasks";
import type { CareTask, CareTaskCreate } from "../../Types/CareTask.types";
import petStyles from "@/Features/Pets/Pages/PetsPage.module.css";
import styles from "./CareTasksPage.module.css";

const PAGE_SIZE = 10;
type Filter = "all" | "open" | "completed";
type Editor = { mode: "add" } | { mode: "edit"; task: CareTask } | null;

export default function CareTasksPage() {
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
  // Reset forms, filters and pending requests when navigating to another pet.
  return <CareTasksView key={id} petId={id} />;
}

function CareTasksView({ petId }: { petId: number }) {
  const {
    pet,
    error: petError,
    isLoading: petLoading,
    reload: reloadPet,
  } = usePet(petId);
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Editor>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const actionPending = useRef(false);
  const {
    data,
    error,
    isLoading,
    reload,
    createTask,
    updateTask,
    completeTask,
    removeTask,
  } = useCareTasks({
    petId,
    page,
    limit: PAGE_SIZE,
    completed: filter === "all" ? undefined : filter === "completed",
  });
  usePageTitle(pet ? ["My Pets", pet.name, "Care tasks"] : null);
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  const busy = isLoading || pendingId !== null;

  useEffect(() => {
    if (!isLoading && data?.page === page && page > totalPages)
      setPage(totalPages);
  }, [data, isLoading, page, totalPages]);

  async function handleSave(values: CareTaskCreate) {
    if (editor?.mode === "edit") {
      await updateTask(editor.task.id, values);
      setNotice("Care task updated.");
    } else {
      await createTask(values);
      setFilter("all");
      setPage(1);
      setNotice("Care task added.");
    }
    setEditor(null);
    setActionError(null);
  }

  async function handleAction(task: CareTask, action: "complete" | "delete") {
    if (actionPending.current) return;
    actionPending.current = true;
    setPendingId(task.id);
    setActionError(null);
    setNotice("");
    try {
      if (action === "complete") await completeTask(task.id);
      else await removeTask(task.id);
      setNotice(
        action === "complete"
          ? `Completed “${task.title}”.`
          : "Care task deleted.",
      );
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Couldn’t update this task. Please try again.",
      );
    } finally {
      actionPending.current = false;
      setPendingId(null);
    }
  }

  if (petLoading) return <p role="status">Loading your companion…</p>;
  if (petError || !pet)
    return (
      <EmptyState
        title="Couldn’t open this pet"
        description={petError?.message ?? "This pet could not be found."}
        action={<Button onClick={reloadPet}>Try again</Button>}
      />
    );

  return (
    <div className={petStyles.page}>
      <header className={petStyles.petHeader}>
        <PetPhoto src={pet.photo_url} name={pet.name} />
        <div className={petStyles.petIdentity}>
          <div className={petStyles.nameRow}>
            <h1>{pet.name}</h1>
            <Badge>{PET_CATEGORY_LABELS[pet.category]}</Badge>
          </div>
          <p className={petStyles.subtitle}>
            {[pet.species, describeAge(pet.age), describeSex(pet.sex)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </header>
      <PetTabs petId={petId} />
      <section className={styles.section} aria-labelledby="care-tasks-heading">
        <div className={styles.toolbar}>
          <div>
            <h2 id="care-tasks-heading">Care tasks</h2>
            <p className={styles.subtitle}>
              A little care, every day. Keep {pet.name}’s to-dos in one place.
            </p>
          </div>
          <Button
            onClick={() => {
              setEditor({ mode: "add" });
              setNotice("");
            }}
            disabled={busy || Boolean(editor) || !data || Boolean(error)}
          >
            <Plus size={17} aria-hidden="true" />
            Add task
          </Button>
        </div>
        <div className={styles.filters}>
          <label htmlFor="care-task-filter">Show</label>
          <select
            id="care-task-filter"
            value={filter}
            disabled={busy || Boolean(editor)}
            onChange={(event) => {
              setFilter(event.target.value as Filter);
              setPage(1);
              setActionError(null);
              setNotice("");
            }}
          >
            <option value="all">All tasks</option>
            <option value="open">Open tasks</option>
            <option value="completed">Completed tasks</option>
          </select>
          <span className={styles.subtitle}>Managed by the pet’s owner</span>
        </div>
        {notice && (
          <p role="status" className={styles.notice}>
            <ClipboardCheck size={17} aria-hidden="true" />
            {notice}
          </p>
        )}
        {actionError && (
          <p role="alert" className={styles.error}>
            {actionError}
          </p>
        )}
        {editor && (
          <CareTaskForm
            key={editor.mode === "edit" ? editor.task.id : "new"}
            initial={editor.mode === "edit" ? editor.task : undefined}
            onSubmit={handleSave}
            onCancel={() => setEditor(null)}
          />
        )}
        {isLoading && <p role="status">Loading care tasks…</p>}
        {error && (
          <EmptyState
            title="Couldn’t load care tasks"
            description={error.message}
            action={<Button onClick={reload}>Try again</Button>}
          />
        )}
        {!isLoading && !error && data?.total === 0 && (
          <EmptyState
            title={
              filter === "all"
                ? "No care tasks yet"
                : filter === "open"
                  ? "No open tasks"
                  : "No completed tasks yet"
            }
            description={
              filter === "all"
                ? `Add a task for ${pet.name}, like refreshing water or cleaning their space.`
                : filter === "open"
                  ? "You’re all caught up. Add a task whenever something needs doing."
                  : "Tasks you complete will appear here."
            }
            action={
              !editor && filter !== "completed" ? (
                <Button onClick={() => setEditor({ mode: "add" })}>
                  Add a care task
                </Button>
              ) : undefined
            }
          />
        )}
        {data && !isLoading && !error && (
          <ul className={styles.list}>
            {data.data.map((task) => (
              <li key={task.id}>
                <CareTaskTile
                  task={task}
                  disabled={busy || Boolean(editor)}
                  pending={pendingId === task.id}
                  onEdit={(value) => {
                    setEditor({ mode: "edit", task: value });
                    setNotice("");
                  }}
                  onComplete={(value) => {
                    void handleAction(value, "complete");
                  }}
                  onDelete={(value) => {
                    void handleAction(value, "delete");
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        {data && totalPages > 1 && (
          <nav className={styles.pager} aria-label="Care task pages">
            <Button
              variant="secondary"
              disabled={page <= 1 || busy || Boolean(editor)}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <span>
              Page {page} of {totalPages}
            </span>
            <Button
              variant="secondary"
              disabled={page >= totalPages || busy || Boolean(editor)}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </nav>
        )}
      </section>
    </div>
  );
}
