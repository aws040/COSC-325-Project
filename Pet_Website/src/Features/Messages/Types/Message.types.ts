import type { Pet, VetBrief } from "@/Features/Pets/Types/Pet.types";

export interface Message {
  id: number;
  sender: "you" | "care_team";
  body: string;
  sent_at: string;
}
export interface Conversation {
  id: number;
  veterinarian: VetBrief;
  owner_name: string;
  pet: Pick<
    Pet,
    | "id"
    | "name"
    | "category"
    | "species"
    | "breed"
    | "age"
    | "sex"
    | "photo_url"
    | "diet"
  >;
  unread_count: number;
  messages: Message[];
}
