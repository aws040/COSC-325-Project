/** Every API path in one place (relative to API_BASE_URL, see docs/api-endpoints.md). */
export const ENDPOINTS = {
  auth: {
    register: "/auth/register",
    login: "/auth/login",
    logout: "/auth/logout",
  },
  me: "/users/me",
  myPatients: "/users/me/patients",
  veterinarianProfile: "/users/me/veterinarian-profile",
  veterinarians: "/veterinarians",
  pets: "/pets",
  pet: (petId: number | string) => `/pets/${petId}`,
  petPhoto: (petId: number | string) => `/pets/${petId}/photo`,
  petHistory: (petId: number | string) => `/pets/${petId}/history`,
  petCareTasks: (petId: number | string) => `/pets/${petId}/care-tasks`,
  careTask: (petId: number | string, taskId: number | string) => `/pets/${petId}/care-tasks/${taskId}`,
  completeCareTask: (petId: number | string, taskId: number | string) => `/pets/${petId}/care-tasks/${taskId}/complete`,
  historyEntry: (entryId: number | string) => `/history/${entryId}`,
  assistant: {
    status: "/assistant/status",
    ask: "/assistant/ask",
  },
  appointments: "/appointments",
  appointment: (appointmentId: number | string) => `/appointments/${appointmentId}`,
} as const;
