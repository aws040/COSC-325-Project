import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { EmptyState } from "@/Components/Feedback/EmptyState";
import { Button, getButtonClassName } from "@/Components/UI/Button";
import { Card, CardHeading } from "@/Components/UI/Card";
import { Select } from "@/Components/UI/Select";
import { ROUTES } from "@/Config/Routes";
import { ApiError } from "@/Lib/Api/Clients";
import { useScheduleAppointment } from "../Hooks/UseScheduleAppointment";
import type { AppointmentCreate } from "../Types/Appointment.types";
import styles from "./ScheduleAppointmentPage.module.css";

type FieldName = "pet_id" | "title" | "starts_at";

function localDateTimeValue(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export default function ScheduleAppointmentPage() {
  const navigate = useNavigate();
  const { pets, error: petsError, isLoading, reload, schedule } = useScheduleAppointment();
  const eligiblePets = useMemo(() => pets.filter((pet) => pet.veterinarian), [pets]);
  const [petId, setPetId] = useState("");
  const [title, setTitle] = useState("Wellness checkup");
  const [startsAt, setStartsAt] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const minStart = localDateTimeValue(new Date(Date.now() + 60_000));
  const selectedPet = eligiblePets.find((pet) => pet.id === Number(petId));

  useEffect(() => {
    setLocation(selectedPet?.veterinarian?.clinic_name ?? "");
  }, [selectedPet]);

  function validate() {
    const found: Partial<Record<FieldName, string>> = {};
    if (!selectedPet) found.pet_id = "Choose a pet with an assigned veterinarian.";
    if (!title.trim()) found.title = "Enter a reason for the visit.";
    if (!startsAt) found.starts_at = "Choose a date and time.";
    else if (new Date(startsAt).getTime() <= Date.now()) {
      found.starts_at = "Choose a time in the future.";
    }
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;

    const start = new Date(startsAt);
    const body: AppointmentCreate = {
      pet_id: Number(petId),
      title: title.trim(),
      starts_at: start.toISOString(),
      ends_at: new Date(start.getTime() + 30 * 60_000).toISOString(),
      time_zone: timeZone,
      location: location.trim() || null,
      notes: notes.trim() || null,
    };

    setSaving(true);
    try {
      await schedule(body);
      navigate(ROUTES.appointments);
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        const fromServer: Partial<Record<FieldName, string>> = {};
        for (const field of ["pet_id", "title", "starts_at"] as const) {
          if (error.fields[field]) fromServer[field] = error.fields[field];
        }
        setErrors(fromServer);
      }
      setFormError(error instanceof Error ? error.message : "Could not schedule this appointment.");
      setSaving(false);
    }
  }

  const fieldError = (field: FieldName) =>
    errors[field] ? <p className={styles.error}>{errors[field]}</p> : null;

  if (isLoading) return <p role="status">Loading your pets…</p>;
  if (petsError) {
    return (
      <EmptyState
        title="Couldn't load your pets"
        description={petsError.message}
        action={<Button onClick={reload}>Try again</Button>}
      />
    );
  }
  if (!eligiblePets.length) {
    return (
      <EmptyState
        title={pets.length ? "Connect a veterinarian first" : "Add a pet first"}
        description={
          pets.length
            ? "Appointments are sent to the veterinarian assigned to your pet. Update a pet's care team before booking."
            : "Add your pet and connect them with a veterinarian to request a visit."
        }
        action={
          <Link to={pets.length ? ROUTES.pets : ROUTES.addPet} className={getButtonClassName()}>
            {pets.length ? "View your pets" : "Add a pet"}
          </Link>
        }
      />
    );
  }

  return (
    <div className={styles.page}>
      <header>
        <p className={styles.eyebrow}>Request a visit</p>
        <h1>Schedule an appointment</h1>
        <p className={styles.subtitle}>
          Choose a time that works for you. Your veterinarian will confirm the request.
        </p>
      </header>

      <Card className={styles.card}>
        <CardHeading title="Appointment details" />
        {formError && <p className={styles.banner} role="alert">{formError}</p>}
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label htmlFor="appointment-pet">Pet *</label>
            <Select
              id="appointment-pet"
              value={petId}
              onChange={setPetId}
              options={[
                { value: "", label: "Choose a pet" },
                ...eligiblePets.map((pet) => ({ value: String(pet.id), label: pet.name })),
              ]}
              fullWidth
              variant="field"
              aria-invalid={Boolean(errors.pet_id)}
              disabled={saving}
            />
            {fieldError("pet_id")}
          </div>

          <div className={styles.field}>
            <label htmlFor="appointment-title">Reason for visit *</label>
            <input
              id="appointment-title"
              value={title}
              maxLength={100}
              onChange={(event) => setTitle(event.target.value)}
              aria-invalid={Boolean(errors.title)}
              disabled={saving}
            />
            {fieldError("title")}
          </div>

          <div className={styles.field}>
            <label htmlFor="appointment-start">Preferred date and time *</label>
            <input
              id="appointment-start"
              type="datetime-local"
              min={minStart}
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
              aria-invalid={Boolean(errors.starts_at)}
              aria-describedby="appointment-time-zone"
              disabled={saving}
            />
            <p id="appointment-time-zone" className={styles.hint}>Times shown in {timeZone}.</p>
            {fieldError("starts_at")}
          </div>

          <div className={styles.field}>
            <label htmlFor="appointment-location">Location <span>(optional)</span></label>
            <input
              id="appointment-location"
              value={location}
              maxLength={200}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Clinic or meeting location"
              disabled={saving}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="appointment-notes">Notes <span>(optional)</span></label>
            <textarea
              id="appointment-notes"
              rows={4}
              maxLength={2000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Anything your veterinarian should know?"
              disabled={saving}
            />
          </div>

          <p className={styles.hint}>Requests are 30 minutes and remain pending until your veterinarian responds.</p>
          <div className={styles.actions}>
            <Button type="submit" disabled={saving}>{saving ? "Sending request…" : "Request appointment"}</Button>
            <Link to={ROUTES.appointments} className={getButtonClassName({ variant: "secondary" })}>
              Cancel
            </Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
