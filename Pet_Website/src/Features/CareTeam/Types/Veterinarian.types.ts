/** A veterinarian as shown to other users (public fields only). */
export interface Veterinarian {
  id: number;
  first_name: string;
  last_name: string;
  clinic_name: string | null;
  specialty: string | null;
}
