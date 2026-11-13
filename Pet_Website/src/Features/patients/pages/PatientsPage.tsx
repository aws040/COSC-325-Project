import { useState } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/feedback/emptystate";
import { Button, getButtonClassName } from "@/components/ui/button";
import { ROUTES } from "@/Config/routes";
import { useAuth } from "@/Features/auth/hooks/useAuth";
import { describeError } from "@/Features/health-history/historyFormat";
import { PatientCard } from "@/Features/patients/Components/PatientCard";
import { usePatients } from "@/Features/patients/hooks/usePatients";
import styles from "./PatientsPage.module.css";

const PAGE_SIZE = 12;

/** /patients: the pets whose owners chose you as their veterinarian. Veterinarians only. */
export default function PatientsPage() {
  const { user } = useAuth();

  if (!user?.is_veterinarian) {
    return (
      <EmptyState
        title="This page is for veterinarians"
        description="Patients appear here for people with a veterinarian account."
        action={
          <Link to={ROUTES.overview} className={getButtonClassName({ variant: "secondary" })}>
            Back to Overview
          </Link>
        }
      />
    );
  }
  return <PatientsView />;
}

function PatientsView() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, reload } = usePatients(page, PAGE_SIZE);

  const patients = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Your patients</h1>
        <p className={styles.subtitle}>
          Pets whose owners have chosen you as their veterinarian.
          {total > 0 ? ` ${total} in total.` : ""}
        </p>
      </header>

      {isLoading && !data ? <p role="status">Loading patients…</p> : null}

      {error && !data ? (
        <EmptyState
          title="Couldn’t load your patients"
          description={describeError(error)}
          action={
            <Button variant="secondary" onClick={reload}>
              Try again
            </Button>
          }
        />
      ) : null}

      {!isLoading && !error && total === 0 ? (
        <EmptyState
          title="No patients yet"
          description="When an owner selects you as their pet’s veterinarian, the pet will appear here."
        />
      ) : null}

      {patients.length > 0 ? (
        <ul className={styles.list}>
          {patients.map((pet) => (
            <li key={pet.id}>
              <PatientCard pet={pet} />
            </li>
          ))}
        </ul>
      ) : null}

      {totalPages > 1 ? (
        <nav className={styles.pager} aria-label="Patient pages">
          <Button variant="secondary" onClick={() => setPage(page - 1)} disabled={page <= 1}>
            Previous
          </Button>
          <span className={styles.pageInfo}>
            Page {page} of {totalPages}
          </span>
          <Button variant="secondary" onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
            Next
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
