import type { Pet, VetBrief } from "@/Features/Pets/Types/Pet.types";

/** Display contract for the appointment card. */
export interface Appointment {
  id: number;
  owner_id: number;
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

export type AppointmentStatus = Appointment["status"];

export interface AppointmentCreate {
  pet_id: number;
  title: string;
  starts_at: string;
  ends_at: string;
  time_zone: string;
  location?: string | null;
  notes?: string | null;
}

/** Query parameters for listing appointments. */
export interface AppointmentListParams {
  page?: number;
  limit?: number;
  pet_id?: number;
  status?: "confirmed" | "pending" | "cancelled" | "completed";
}
