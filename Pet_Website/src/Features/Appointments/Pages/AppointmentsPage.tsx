import { useState } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/Components/Feedback/EmptyState";
import { Button, getButtonClassName } from "@/Components/UI/Button";
import { Card } from "@/Components/UI/Card";
import { Select } from "@/Components/UI/Select";
import { ROUTES } from "@/Config/Routes";
import { AppointmentCard } from "../Components/AppointmentCard/AppointmentCard";
import { useAppointments } from "../Hooks/UseAppointments";
import { updateAppointmentStatus } from "../Api/AppointmentsApi";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";
import type { Appointment, AppointmentListParams, AppointmentStatus } from "../Types/Appointment.types";
import styles from "./AppointmentsPage.module.css";

const STATUS_OPTIONS: { value: AppointmentListParams["status"]; label: string }[] = [
  { value: undefined, label: "All appointments" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default function AppointmentsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<AppointmentListParams["status"]>(undefined);
  const params: AppointmentListParams = { page, limit: 12, status };
  const { data, error, isLoading, reload } = useAppointments(params);
  const { user } = useAuth();
  const pages = data ? Math.ceil(data.total / data.limit) : 0;
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function changeStatus(appointment: Appointment, nextStatus: AppointmentStatus) {
    setUpdatingId(appointment.id);
    setActionError(null);
    try {
      await updateAppointmentStatus(appointment.id, nextStatus);
      setUpdatingId(null);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not update this appointment.");
      setUpdatingId(null);
    }
  }

  function appointmentActions(appointment: Appointment) {
    if (!user || appointment.status === "cancelled" || appointment.status === "completed") return null;
    const isOwner = user.id === appointment.owner_id;
    const isVet = user.id === appointment.veterinarian.id;
    const hasStarted = new Date(appointment.starts_at).getTime() <= Date.now();
    if (isOwner && !hasStarted) {
      return (
        <Button variant="secondary" disabled={updatingId === appointment.id}
          onClick={() => changeStatus(appointment, "cancelled")}>
          Cancel request
        </Button>
      );
    }
    if (!isVet) return null;
    if (appointment.status === "pending") {
      return (
        <>
          <Button disabled={updatingId === appointment.id}
            onClick={() => changeStatus(appointment, "confirmed")}>
            Confirm
          </Button>
          <Button variant="secondary" disabled={updatingId === appointment.id}
            onClick={() => changeStatus(appointment, "cancelled")}>
            Decline
          </Button>
        </>
      );
    }
    return (
      <>
        {!hasStarted && (
          <Button variant="secondary" disabled={updatingId === appointment.id}
            onClick={() => changeStatus(appointment, "cancelled")}>
            Cancel
          </Button>
        )}
        {hasStarted && (
          <Button disabled={updatingId === appointment.id}
            onClick={() => changeStatus(appointment, "completed")}>
            Mark complete
          </Button>
        )}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Stay on schedule</p>
          <h1>Appointments</h1>
          <p className={styles.subtitle}>
            Upcoming visits, check-ups, and everything in between.
          </p>
        </div>
        <Link to={ROUTES.scheduleAppointment} className={getButtonClassName()}>
          <Plus size={18} aria-hidden="true" />
          Schedule appointment
        </Link>
      </header>
      <div className={styles.toolbar}>
        <div>
          <h2>Your appointments</h2>
          {data && (
            <p>
              {data.total} {data.total === 1 ? "appointment" : "appointments"}
              {status ? ` · ${STATUS_OPTIONS.find((s) => s.value === status)?.label}` : ""}
            </p>
          )}
        </div>
        <Select
          aria-label="Filter appointments by status"
          value={status ?? ""}
          options={STATUS_OPTIONS.map((opt) => ({ value: opt.value ?? "", label: opt.label }))}
          onChange={(val) => {
            setStatus((val as AppointmentListParams["status"]) || undefined);
            setPage(1);
          }}
        />
      </div>
      {actionError && <p role="alert">{actionError}</p>}
      {isLoading ? (
        <p role="status">Loading your appointments…</p>
      ) : error ? (
        <EmptyState
          title="Couldn't load your appointments"
          description={error.message}
          action={<Button onClick={reload}>Try again</Button>}
        />
      ) : data?.data.length ? (
        <ul className={styles.list}>
          {data.data.map((appointment) => (
            <li key={appointment.id}>
              <AppointmentCard appointment={appointment} actions={appointmentActions(appointment)} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={
            status ? "No appointments with this status" : "No appointments yet"
          }
          description={
            status
              ? "Try selecting a different status to see more appointments."
              : "Schedule your first appointment to get started."
          }
          action={
            status ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setStatus(undefined);
                  setPage(1);
                }}
              >
                Show all appointments
              </Button>
            ) : (
              <Link to={ROUTES.scheduleAppointment} className={getButtonClassName()}>
                Schedule your first appointment
              </Link>
            )
          }
        />
      )}
      {pages > 1 && (
        <nav className={styles.pager} aria-label="Appointment pages">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {page} of {pages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </nav>
      )}
      <Card tone="tint" className={styles.callout}>
        <CalendarDays size={28} strokeWidth={1.5} aria-hidden="true" />
        <div>
          <h2>Never miss a check-up.</h2>
          <p className={styles.muted}>
            Keep track of upcoming visits and stay on top of your pet's health
            schedule.
          </p>
        </div>
      </Card>
    </div>
  );
}
