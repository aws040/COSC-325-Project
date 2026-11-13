import type { Pet, VetBrief } from "@/Features/pets/types/pet.types";

/** Display contract for the appointment card; scheduling API is still to be built. */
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
