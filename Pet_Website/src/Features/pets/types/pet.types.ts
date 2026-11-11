export type Sex = "male" | "female" | "unknown";
export type ActivityLevel = "low" | "moderate" | "high";

export const PET_CATEGORIES = ["dog", "cat", "bird", "small_mammal", "reptile", "other"] as const;
export type PetCategory = (typeof PET_CATEGORIES)[number];

/** Labels for the category buttons and badges (matches the design). */
export const PET_CATEGORY_LABELS: Record<PetCategory, string> = {
  dog: "Dog",
  cat: "Cat",
  bird: "Bird",
  small_mammal: "Small mammal",
  reptile: "Reptile",
  other: "Other / Exotic",
};

export interface Age {
  years: number;
  months: number;
}

export interface VetBrief {
  id: number;
  first_name: string;
  last_name: string;
  clinic_name: string | null;
  specialty: string | null; // e.g. "Exotic animal care"
}

export interface Pet {
  id: number;
  name: string;
  category: PetCategory;
  species: string;                  // species / common name, e.g. "Ball Python"
  scientific_name: string | null;
  breed: string | null;
  sex: Sex;
  date_of_birth: string | null;     // "YYYY-MM-DD"
  date_of_birth_is_estimate: boolean;
  age: Age | null;                  // calculated by the server
  with_you_since: string | null;    // "YYYY-MM-DD"
  weight_kg: number | null;
  weight_recorded_on: string | null;
  microchip_number: string | null;
  /** Relative URL, use directly as <img src>. null if no photo. */
  photo_url: string | null;
  veterinarian: VetBrief | null;
  veterinarian_name_other: string | null;
  /** The design's "Diet, habitat & handling notes" box. */
  diet: string | null;
  allergies: string | null;
  medications: string | null;
  activity_level: ActivityLevel | null;
  activity_notes: string | null;
  created_at: string;
  updated_at: string;
}

/** Body of POST /pets. The owner is taken from the login token, never sent. */
export interface PetCreate {
  name: string;
  category: PetCategory;
  species: string;
  scientific_name?: string | null;
  breed?: string | null;
  sex?: Sex;
  date_of_birth?: string | null;
  date_of_birth_is_estimate?: boolean;
  with_you_since?: string | null;
  weight_kg?: number | null;
  weight_recorded_on?: string | null; // defaults to today if weight_kg is sent without it
  microchip_number?: string | null;   // 9 to 15 digits
  veterinarian_id?: number | null;
  veterinarian_name_other?: string | null; // don't send together with veterinarian_id
  diet?: string | null;
  allergies?: string | null;
  medications?: string | null;
  activity_level?: ActivityLevel | null;
  activity_notes?: string | null;
}

/** Body of PATCH /pets/{id}: send only what changed (null clears an optional field). */
export type PetUpdate = Partial<PetCreate>;

export interface PetListParams {
  page?: number;
  limit?: number;
  category?: PetCategory;
  species?: string;
  sort?: "name" | "-created_at";
}
