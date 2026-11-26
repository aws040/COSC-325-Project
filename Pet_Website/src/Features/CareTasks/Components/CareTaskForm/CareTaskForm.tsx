import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "@/Components/UI/Button";
import { ApiError } from "@/Lib/Api/Clients";
import type { CareTask, CareTaskCreate } from "../../Types/CareTask.types";
import styles from "./CareTaskForm.module.css";

interface CareTaskFormProps {
  initial?: CareTask;
  onSubmit: (values: CareTaskCreate) => Promise<void>;
  onCancel: () => void;
}

export function CareTaskForm({
  initial,
  onSubmit,
  onCancel,
}: CareTaskFormProps) {
  const uid = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [dueDate, setDueDate] = useState(initial?.due_date ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    setError(null);
    const found: Record<string, string> = {};
    if (!title.trim()) found.title = "Give this task a short title.";
    else if (title.trim().length > 150)
      found.title = "Use 150 characters or fewer.";
    if (notes.trim().length > 5000)
      found.notes = "Use 5,000 characters or fewer.";
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Check the highlighted fields.");
      if (found.title) titleRef.current?.focus();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        notes: notes.trim() || null,
        due_date: dueDate || null,
      });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(
        err instanceof Error
          ? err.message
          : "Couldn’t save this task. Please try again.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit}
      aria-labelledby={`${uid}-heading`}
      noValidate
    >
      <h3 id={`${uid}-heading`}>
        {initial ? "Edit care task" : "Add a care task"}
      </h3>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={saving} className={styles.fields}>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={`${uid}-title`}>Task title *</label>
            <input
              id={`${uid}-title`}
              ref={titleRef}
              value={title}
              maxLength={150}
              required
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Refresh water bowl"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? `${uid}-title-error` : undefined}
            />
            {errors.title && (
              <p id={`${uid}-title-error`} className={styles.fieldError}>
                {errors.title}
              </p>
            )}
          </div>
          <div className={styles.field}>
            <label htmlFor={`${uid}-date`}>Due date · Optional</label>
            <input
              id={`${uid}-date`}
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              aria-invalid={Boolean(errors.due_date)}
              aria-describedby={
                errors.due_date ? `${uid}-date-error` : undefined
              }
            />
            {errors.due_date && (
              <p id={`${uid}-date-error`} className={styles.fieldError}>
                {errors.due_date}
              </p>
            )}
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor={`${uid}-notes`}>Notes · Optional</label>
          <textarea
            id={`${uid}-notes`}
            rows={3}
            maxLength={5000}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            aria-invalid={Boolean(errors.notes)}
            aria-describedby={errors.notes ? `${uid}-notes-error` : undefined}
          />
          {errors.notes && (
            <p id={`${uid}-notes-error`} className={styles.fieldError}>
              {errors.notes}
            </p>
          )}
        </div>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">
            <Check size={16} aria-hidden="true" />
            {saving ? "Saving…" : initial ? "Save changes" : "Save task"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
