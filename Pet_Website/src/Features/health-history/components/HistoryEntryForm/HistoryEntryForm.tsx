import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import buttons from "@/Features/health-history/components/historyButtons.module.css";
import { describeError, todayISO } from "@/Features/health-history/historyFormat";
import { ENTRY_TYPES, ENTRY_TYPE_LABELS } from "@/Features/health-history/types/history.types";
import type { EntryType, HistoryCreate, HistoryEntry } from "@/Features/health-history/types/history.types";
import { ApiError } from "@/lib/api/clients";
import styles from "./HistoryEntryForm.module.css";

interface HistoryEntryFormProps {
  /** Pass an existing entry to edit it; leave out to add a new one. */
  initial?: HistoryEntry;
  /** Should save the entry and throw if it fails (an ApiError shows its messages in the form). */
  onSubmit: (values: HistoryCreate) => Promise<void>;
  onCancel: () => void;
}

type FieldName = "entry_type" | "title" | "entry_date" | "notes";
type FieldErrors = Partial<Record<FieldName, string>>;
const FORM_FIELDS: readonly string[] = ["entry_type", "title", "entry_date", "notes"];

export function HistoryEntryForm({ initial, onSubmit, onCancel }: HistoryEntryFormProps) {
  const uid = useId();
  const titleRef = useRef<HTMLInputElement>(null);

  const [entryType, setEntryType] = useState<EntryType>(initial?.entry_type ?? "checkup");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [entryDate, setEntryDate] = useState(initial?.entry_date ?? todayISO());
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Put the cursor in the form when it opens.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  function validate(): FieldErrors {
    const found: FieldErrors = {};
    if (!title.trim()) found.title = "Give this entry a short title.";
    if (!entryDate) found.entry_date = "Choose the date it happened.";
    else if (entryDate > todayISO()) found.entry_date = "The date can’t be in the future.";
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await onSubmit({
        entry_type: entryType,
        title: title.trim(),
        entry_date: entryDate,
        notes: notes.trim() || null,
      });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        // Show the server's per-field messages next to the matching inputs.
        const fromServer: FieldErrors = {};
        for (const [field, message] of Object.entries(error.fields)) {
          if (FORM_FIELDS.includes(field)) fromServer[field as FieldName] = message;
        }
        setErrors(fromServer);
      }
      setFormError(describeError(error));
      setSaving(false);
    }
    // On success the parent closes the form, so there is nothing more to do here.
  }

  const id = (name: string) => `${uid}-${name}`;
  const describedBy = (name: FieldName) => (errors[name] ? id(`${name}-error`) : undefined);

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <h2 className={styles.heading}>{initial ? "Edit entry" : "Add a history entry"}</h2>
      <p className={styles.hint}>
        * Required fields. Entries you add are labelled with your name, and only you can change them.
      </p>

      {formError ? (
        <p className={styles.banner} role="alert">
          {formError}
        </p>
      ) : null}

      <div className={styles.row}>
        <div className={styles.field}>
          <label htmlFor={id("type")} className={styles.label}>
            Type *
          </label>
          <select
            id={id("type")}
            className={styles.input}
            value={entryType}
            onChange={(e) => setEntryType(e.target.value as EntryType)}
            aria-invalid={Boolean(errors.entry_type)}
            aria-describedby={describedBy("entry_type")}
          >
            {ENTRY_TYPES.map((type) => (
              <option key={type} value={type}>
                {ENTRY_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
          {errors.entry_type ? (
            <p id={id("entry_type-error")} className={styles.error}>
              {errors.entry_type}
            </p>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor={id("date")} className={styles.label}>
            Date *
          </label>
          <input
            id={id("date")}
            type="date"
            className={styles.input}
            value={entryDate}
            max={todayISO()}
            onChange={(e) => setEntryDate(e.target.value)}
            aria-invalid={Boolean(errors.entry_date)}
            aria-describedby={describedBy("entry_date")}
          />
          {errors.entry_date ? (
            <p id={id("entry_date-error")} className={styles.error}>
              {errors.entry_date}
            </p>
          ) : null}
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor={id("title")} className={styles.label}>
          Title *
        </label>
        <input
          id={id("title")}
          ref={titleRef}
          type="text"
          className={styles.input}
          value={title}
          maxLength={150}
          placeholder="e.g. Rabies booster"
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={describedBy("title")}
        />
        {errors.title ? (
          <p id={id("title-error")} className={styles.error}>
            {errors.title}
          </p>
        ) : null}
      </div>

      <div className={styles.field}>
        <label htmlFor={id("notes")} className={styles.label}>
          Notes <span className={styles.optional}>· Optional</span>
        </label>
        <textarea
          id={id("notes")}
          className={`${styles.input} ${styles.textarea}`}
          value={notes}
          rows={4}
          placeholder="Anything worth remembering: how it went, what to watch for, follow-up."
          onChange={(e) => setNotes(e.target.value)}
          aria-invalid={Boolean(errors.notes)}
          aria-describedby={describedBy("notes")}
        />
        {errors.notes ? (
          <p id={id("notes-error")} className={styles.error}>
            {errors.notes}
          </p>
        ) : null}
      </div>

      <div className={styles.buttons}>
        <button
          type="button"
          className={`${buttons.button} ${buttons.secondary}`}
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button type="submit" className={`${buttons.button} ${buttons.primary}`} disabled={saving}>
          <Check size={16} strokeWidth={2} aria-hidden="true" />
          {saving ? "Saving…" : initial ? "Save changes" : "Save entry"}
        </button>
      </div>
    </form>
  );
}
