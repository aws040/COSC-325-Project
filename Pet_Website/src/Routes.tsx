import { Link, Navigate, createBrowserRouter, useLocation, useNavigate } from "react-router-dom";
import {useEffect, useState} from "react";
import { EmptyState } from "@/Components/Feedback/EmptyState";
import { PageShell } from "@/Components/Layout/PageShell";
import { Button, getButtonClassName } from "@/Components/UI/Button";
import { ROUTES } from "@/Config/Routes";
import type { RouteHandle } from "@/Config/Routes";
import AppointmentsPage from "@/Features/Appointments/Pages/AppointmentsPage";
import ScheduleAppointmentPage from "@/Features/Appointments/Pages/ScheduleAppointmentPage";
import AssistantPage from "@/Features/Assistant/Pages/AssistantPage";
import { useAuth } from "@/Features/Auth/Hooks/UseAuth";
import { describeAuthError } from "@/Features/Auth/AuthErrors";
import { mapServerFields } from "@/Features/Auth/AuthValidation";
import type { RegisterFormErrors } from "@/Features/Auth/AuthValidation";
import { useRedirectWhenSignedIn } from "@/Features/Auth/Hooks/UseRedirectWhenSignedIn";
import { RegisterPage } from "@/Features/Auth/Pages/RegisterPage";
import {SignInPage} from "@/Features/Auth/Pages/SignInPage";
import type { SigninCredentials } from "@/Features/Auth/Pages/SignInPage";
import type { RegisterRequest } from "@/Features/Auth/Types/Auth.types";
import HealthHistoryPage from "@/Features/HealthHistory/Pages/HealthHistoryPage";
import CareTasksPage from "@/Features/CareTasks/Pages/CareTasksPage";
import ConversationsPage from "@/Features/Messages/Pages/ConversationsPage";
import OverviewPage from "@/Features/Overview/Pages/OverviewPage";
import PatientsPage from "@/Features/Patients/Pages/PatientsPage";
import AddPetPage from "@/Features/Pets/Pages/AddPetPage";
import PetProfilePage from "@/Features/Pets/Pages/PetProfilePage";
import PetsOverviewPage from "@/Features/Pets/Pages/PetsOverviewPage";

function SignInRoute() {
  const { login } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useRedirectWhenSignedIn();

  async function handleSubmit(credentials: SigninCredentials) {
    setSubmitting(true);
    setError(null);
    try {
      await login(credentials); // on success the redirect above takes over, so stay in "submitting"
    } catch (err) {
      setError(describeAuthError(err).message);
      setSubmitting(false);
    }
  }

  return <SignInPage onSubmit={handleSubmit} isLoading={submitting} error={error} />;
}

function RegisterRoute() {
  const { register } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RegisterFormErrors>({});
  useRedirectWhenSignedIn();

  async function handleSubmit(details: RegisterRequest) {
    setSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      await register(details);
    } catch (err) {
      const info = describeAuthError(err);
      setError(info.message);
      setFieldErrors(mapServerFields(info.fields));
      setSubmitting(false);
    }
  }

  return <RegisterPage onSubmit={handleSubmit} isSubmitting={submitting} error={error} fieldErrors={fieldErrors} />;
}

/** Everything except sign-in needs a logged-in user; everyone else is sent to sign-in. */
function RequireAuth() {
  const {user, isLoading, error, refreshUser, logout} = useAuth();
  const location = useLocation();

  if (isLoading) return <p role="status">Loading…</p>;

  // Couldn't find out who this is because the server is down: don't throw them to sign-in.
  if (error && !user) {
    return (
        <EmptyState
            title="Can’t reach the server"
            description={error.message}
            action={<Button onClick={refreshUser}>Try again</Button>}
        />
    );
  }

  if (!user) return <Navigate to={ROUTES.signIn} replace state={{from: location}}/>;
  return <PageShell user={user} onLogout={logout}/>;
}

function NotFound() {
  return (
      <EmptyState
          title="Page not found"
          description="That page doesn’t exist, or it has moved."
          action={
            <Link to={ROUTES.overview} className={getButtonClassName({variant: "secondary"})}>
              Back to Overview
            </Link>
          }
      />
  );
}

/**
 * The route tree. `handle.crumb` is the label shown in the header; pages that know
 * more (like a pet's name) can override it with UsePageTitle().
 * Paths below are relative to their parent, so "new" here means /pets/new.
 */
export const router = createBrowserRouter([
  { path: ROUTES.signIn, element: <SignInRoute /> },
  { path: ROUTES.register, element: <RegisterRoute /> },
  {
    element: <RequireAuth />,
    children: [
      {
        index: true,
        element: <OverviewPage />,
        handle: { crumb: "Overview" } satisfies RouteHandle,
      },
      {
        path: "pets",
        handle: { crumb: "My Pets" } satisfies RouteHandle,
        children: [
          { index: true, element: <PetsOverviewPage /> },
          { path: "new", element: <AddPetPage />, handle: { crumb: "Add Pet" } satisfies RouteHandle },
          {
            path: ":petId",
            handle: { crumb: "Pet" } satisfies RouteHandle,
            children: [
              { index: true, element: <PetProfilePage /> },
              {
                path: "care-tasks",
                element: <CareTasksPage />,
                handle: { crumb: "Care tasks" } satisfies RouteHandle,
              },
              {
                path: "history",
                element: <HealthHistoryPage />,
                handle: { crumb: "Health History" } satisfies RouteHandle,
              },
            ],
          },
        ],
      },
      {
        path: "patients", // veterinarians; the page itself explains if you aren't one
        element: <PatientsPage />,
        handle: { crumb: "My Patients" } satisfies RouteHandle,
      },
      {
        path: "appointments",
        handle: { crumb: "Appointments" } satisfies RouteHandle,
        children: [
          { index: true, element: <AppointmentsPage /> },
          {
            path: "schedule",
            element: <ScheduleAppointmentPage />,
            handle: { crumb: "Schedule" } satisfies RouteHandle,
          },
        ],
      },
      {
        path: "messages",
        element: <ConversationsPage />,
        handle: { crumb: "Messages" } satisfies RouteHandle,
      },
      {
        path: "assistant", // placeholder until the AI section is built; link hidden unless enabled
        element: <AssistantPage />,
        handle: { crumb: "Assistant" } satisfies RouteHandle,
      },
      { path: "*", element: <NotFound />, handle: { crumb: "Not found" } satisfies RouteHandle },
    ],
  },
]);
