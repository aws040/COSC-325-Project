import type { Pet, VetBrief } from "@/Features/Pets/Types/Pet.types";

/** Display contract for the appointment card. */
export interface Appointment {
  id: number;
  title: string;
  starts_at: string;
  ends_at: string;
  time_zone: string;
  status: "confirmed" | "pending" | "cancelled" | "completed";
  location: string;
  notes: string | null;
  pet: Pick<Pet, "id" | "name" | "species" | "breed" | "photo_url">;
  veterinarian: VetBrief;
}

/** Query parameters for listing appointments. */
export interface AppointmentListParams {
  page?: number;
  limit?: number;
  status?: "confirmed" | "pending" | "cancelled" | "completed";
}
