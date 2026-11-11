export const ENTRY_TYPES = [
  "vaccination",
  "checkup",
  "illness",
  "medication",
  "surgery",
  "other",
] as const;

export type EntryType = (typeof ENTRY_TYPES)[number];

/** Labels for dropdowns and badges. */
export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  vaccination: "Vaccination",
  checkup: "Checkup",
  illness: "Illness",
  medication: "Medication",
  surgery: "Surgery",
  other: "Other",
};

/** Who wrote an entry, as what, when they wrote it. */
export type AuthorRole = "owner" | "veterinarian";

export interface RecorderBrief {
  id: number;
  first_name: string;
  last_name: string;
}

export interface HistoryEntry {
  id: number;
  pet_id: number;
  entry_type: EntryType;
  title: string;
  entry_date: string; // "YYYY-MM-DD", never in the future
  notes: string | null;
  recorded_by: RecorderBrief | null; // null if that account was deleted
  author_role: AuthorRole;           // "Owner-entered" or "Veterinarian-authored" label
  can_edit: boolean;                 // true only for whoever wrote it: show edit/delete only then
  created_at: string;
  updated_at: string;
}

export interface HistoryCreate {
  entry_type: EntryType;
  title: string;
  entry_date: string;
  notes?: string | null;
}

export type HistoryUpdate = Partial<HistoryCreate>;

export interface HistoryListParams {
  page?: number;
  limit?: number;
  entry_type?: EntryType;
  sort?: "-entry_date" | "entry_date";
}
