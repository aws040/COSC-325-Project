import {
  ClipboardList,
  Pencil,
  Pill,
  Scissors,
  Stethoscope,
  Syringe,
  Thermometer,
  Trash2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import buttons from "@/Features/health-history/components/historyButtons.module.css";
import { describeAuthor, formatEntryDate } from "@/Features/health-history/historyFormat";
import { ENTRY_TYPE_LABELS } from "@/Features/health-history/types/history.types";
import type { EntryType, HistoryEntry } from "@/Features/health-history/types/history.types";
import styles from "./HistoryEntryTile.module.css";

const ICONS: Record<EntryType, LucideIcon> = {
  vaccination: Syringe,
  checkup: Stethoscope,
  illness: Thermometer,
  medication: Pill,
  surgery: Scissors,
  other: ClipboardList,
};

interface HistoryEntryTileProps {
  entry: HistoryEntry;
  onEdit: (entry: HistoryEntry) => void;
  /** Should handle its own errors; the tile just waits for it to finish. */
  onDelete: (entry: HistoryEntry) => Promise<void>;
}

/** One entry in a pet's health history. */
export function HistoryEntryTile({ entry, onEdit, onDelete }: HistoryEntryTileProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const Icon = ICONS[entry.entry_type];
  const author = describeAuthor(entry);

  async function confirmDelete() {
    setDeleting(true);
    try {
      await onDelete(entry);
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <article className={styles.tile}>
      <span className={styles.icon} aria-hidden="true">
        <Icon size={20} strokeWidth={1.6} />
      </span>

      <div className={styles.body}>
        <div className={styles.top}>
          <div>
            <h3 className={styles.title}>{entry.title}</h3>
            <p className={styles.meta}>
              {ENTRY_TYPE_LABELS[entry.entry_type]} ·{" "}
              <time dateTime={entry.entry_date}>{formatEntryDate(entry.entry_date)}</time>
            </p>
          </div>

          {entry.can_edit && !confirming ? (
            <div className={styles.actions}>
              <button
                type="button"
                className={`${buttons.button} ${buttons.ghost}`}
                onClick={() => onEdit(entry)}
                aria-label={`Edit ${entry.title}`}
              >
                <Pencil size={15} strokeWidth={1.8} aria-hidden="true" />
                Edit
              </button>
              <button
                type="button"
                className={`${buttons.button} ${buttons.ghost}`}
                onClick={() => setConfirming(true)}
                aria-label={`Delete ${entry.title}`}
              >
                <Trash2 size={15} strokeWidth={1.8} aria-hidden="true" />
                Delete
              </button>
            </div>
          ) : null}
        </div>

        {entry.notes ? <p className={styles.notes}>{entry.notes}</p> : null}

        {confirming ? (
          <div className={styles.confirm} role="alertdialog" aria-label="Confirm delete">
            <p>Delete this entry? This can’t be undone.</p>
            <div className={styles.confirmButtons}>
              <button
                type="button"
                className={`${buttons.button} ${buttons.secondary}`}
                onClick={() => setConfirming(false)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${buttons.button} ${buttons.danger}`}
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting…" : "Delete entry"}
              </button>
            </div>
          </div>
        ) : null}

        <p className={styles.author}>
          <span className={author.isVet ? styles.vetLabel : styles.ownerLabel}>{author.label}</span>
          {author.name ? <span className={styles.authorName}> · {author.name}</span> : null}
        </p>
      </div>
    </article>
  );
}
