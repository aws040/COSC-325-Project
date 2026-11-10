export type Sex = "male" | "female" | "unknown";
export type ActivityLevel = "low" | "moderate" | "high";

export interface Age {
  years: number;
  months: number;
}

export interface VetBrief {
  id: number;
  first_name: string;
  last_name: string;
  clinic_name: string | null;
}

export interface Pet {
  id: number;
  name: string;
  species: string;
  breed: string | null;
  sex: Sex;
  date_of_birth: string | null; // "YYYY-MM-DD"
  age: Age | null;              // calculated by the server
  veterinarian: VetBrief | null;
  veterinarian_name_other: string | null;
  diet: string | null;
  activity_level: ActivityLevel | null;
  activity_notes: string | null;
  created_at: string;
  updated_at: string;
}

/** Body of POST /pets. owner is taken from the login token, never sent. */
export interface PetCreate {
  name: string;
  species: string;
  breed?: string | null;
  sex?: Sex;
  date_of_birth?: string | null;
  veterinarian_id?: number | null;
  veterinarian_name_other?: string | null; // don't send together with veterinarian_id
  diet?: string | null;
  activity_level?: ActivityLevel | null;
  activity_notes?: string | null;
}

/** Body of PATCH /pets/{id}: send only what changed (null clears an optional field). */
export type PetUpdate = Partial<PetCreate>;

export interface PetListParams {
  page?: number;
  limit?: number;
  species?: string;
  sort?: "name" | "-created_at";
}
