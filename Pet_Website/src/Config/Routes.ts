/** Every URL in the app, in one place. Use these in <Link to=...> instead of typing strings.
 *  Keep in sync with the route tree in src/Routes.tsx. */
export const ROUTES = {
  signIn: "/signin",
  register: "/register",
  overview: "/",
  pets: "/pets",
  addPet: "/pets/new",
  pet: (petId: number | string) => `/pets/${petId}`,
  petHistory: (petId: number | string) => `/pets/${petId}/history`,
  petCareTasks: (petId: number | string) => `/pets/${petId}/care-tasks`,
  appointments: "/appointments",
  scheduleAppointment: "/appointments/schedule",
  messages: "/messages",
  patients: "/patients",   // veterinarians only
  assistant: "/assistant",
} as const;

/** Extra info attached to a route. `crumb` is the label shown in the header. */
export interface RouteHandle {
  crumb?: string;
}
