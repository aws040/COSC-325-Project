import { Link, Navigate, createBrowserRouter, useLocation } from "react-router-dom";
import { EmptyState } from "@/Components/feedback/emptystate";
import { PageShell } from "@/Components/layout/pageshell";
import { ROUTES } from "@/Config/routes";
import type { RouteHandle } from "@/Config/routes";
import { useAuth } from "@/Features/auth/hooks/useAuth";
import SigninPage from "@/Features/auth/pages/Signinpage";
import AppointmentsPage from "@/Features/appointments/pages/AppointmentsPage";
import ScheduleAppointmentPage from "@/Features/appointments/pages/ScheduleAppointmentPage";
import HealthHistoryPage from "@/Features/health-history/pages/HealthHistoryPage";
import ConversationsPage from "@/Features/messages/pages/ConversationsPage";
import OverviewPage from "@/Features/overview/pages/OverviewPage";
import AddPetPage from "@/Features/pets/pages/AddPetPage";
import PetProfilePage from "@/Features/pets/pages/PetProfilePage";
import PetsOverviewPage from "@/Features/pets/pages/PetsOverviewPage";

/** Everything except sign-in needs a logged-in user; everyone else is sent to sign-in. */
function RequireAuth() {
  const { user, isLoading, logout } = useAuth();
  const location = useLocation();

  if (isLoading) return <p role="status">Loading…</p>;
  if (!user) return <Navigate to={ROUTES.signIn} replace state={{ from: location }} />;
  return <PageShell user={user} onLogout={logout} />;
}

function NotFound() {
  return (
    <EmptyState
      title="Page not found"
      description="That page doesn’t exist, or it has moved."
      action={<Link to={ROUTES.overview}>Back to Overview</Link>}
    />
  );
}

/**
 * The route tree. `handle.crumb` is the label shown in the header; pages that know
 * more (like a pet's name) can override it with usePageTitle().
 * Paths below are relative to their parent, so "new" here means /pets/new.
 */
export const router = createBrowserRouter([
  { path: ROUTES.signIn, element: <SigninPage /> },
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
                path: "history",
                element: <HealthHistoryPage />,
                handle: { crumb: "Health History" } satisfies RouteHandle,
              },
            ],
          },
        ],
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
      { path: "*", element: <NotFound />, handle: { crumb: "Not found" } satisfies RouteHandle },
    ],
  },
]);
