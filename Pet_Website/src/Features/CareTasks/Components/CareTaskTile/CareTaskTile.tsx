import { CalendarDays, Check, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/Components/UI/Button";
import { Badge } from "@/Components/UI/Card";
import {
  formatEntryDate,
  todayISO,
} from "@/Features/HealthHistory/HistoryFormat";
import type { CareTask } from "../../Types/CareTask.types";
import styles from "./CareTaskTile.module.css";

interface CareTaskTileProps {
  task: CareTask;
  disabled: boolean;
  pending: boolean;
  onEdit: (task: CareTask) => void;
  onComplete: (task: CareTask) => void;
  onDelete: (task: CareTask) => void;
}

export function CareTaskTile({
  task,
  disabled,
  pending,
  onEdit,
  onComplete,
  onDelete,
}: CareTaskTileProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const overdue =
    !task.completed_at && task.due_date && task.due_date < todayISO();
  return (
    <article
      className={styles.tile}
      aria-labelledby={`care-task-${task.id}`}
      aria-busy={pending}
    >
      <div className={styles.row}>
        <div className={styles.details}>
          <div className={styles.heading}>
            <h3
              id={`care-task-${task.id}`}
              className={task.completed_at ? styles.completed : undefined}
            >
              {task.title}
            </h3>
            {task.completed_at ? (
              <Badge>Completed</Badge>
            ) : overdue ? (
              <span className={styles.overdue}>Overdue</span>
            ) : (
              <Badge>Open</Badge>
            )}
          </div>
          <p className={styles.date}>
            <CalendarDays size={15} aria-hidden="true" />
            {task.due_date
              ? `Due ${formatEntryDate(task.due_date)}`
              : "No due date"}
            {task.completed_at &&
              ` · Completed ${new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(task.completed_at))}`}
          </p>
          {task.notes && <p className={styles.notes}>{task.notes}</p>}
        </div>
        <div className={styles.actions}>
          {!task.completed_at && (
            <Button
              size="sm"
              onClick={() => onComplete(task)}
              disabled={disabled}
              aria-label={`Complete ${task.title}`}
            >
              <Check size={16} aria-hidden="true" />
              {pending ? "Saving…" : "Complete"}
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onEdit(task)}
            disabled={disabled}
            aria-label={`Edit ${task.title}`}
          >
            <Pencil size={15} aria-hidden="true" />
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmDelete(true)}
            disabled={disabled || confirmDelete}
            aria-label={`Delete ${task.title}`}
          >
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>
      {confirmDelete && (
        <div className={styles.confirm}>
          <p>Delete “{task.title}”? This removes the task permanently.</p>
          <div className={styles.actions}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setConfirmDelete(false)}
              disabled={disabled}
            >
              Keep task
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => onDelete(task)}
              disabled={disabled}
            >
              {pending ? "Deleting…" : "Delete task"}
            </Button>
          </div>
        </div>
      )}
    </article>
  );
}
