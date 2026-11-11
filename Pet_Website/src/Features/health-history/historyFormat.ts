import { ApiError } from "@/lib/api/clients";
import type { HistoryEntry } from "@/Features/health-history/types/history.types";
import type { Age } from "@/Features/pets/types/pet.types";

/** "2026-06-18" -> "June 18, 2026". Built from the parts so time zones can't shift the day. */
export function formatEntryDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" }).format(
    new Date(year, month - 1, day),
  );
}

/** Today's date in the browser's time zone as "YYYY-MM-DD" (what <input type="date"> uses). */
export function todayISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** { years: 3, months: 7 } -> "3 years old". Under a year -> "7 months old". */
export function describeAge(age: Age | null): string | null {
  if (!age) return null;
  if (age.years >= 1) return `${age.years} ${age.years === 1 ? "year" : "years"} old`;
  return `${age.months} ${age.months === 1 ? "month" : "months"} old`;
}

/** The label under each entry: "Owner-entered · Amelia Park" or "Veterinarian-authored · Dr. Elena Rivera". */
export function describeAuthor(entry: Pick<HistoryEntry, "author_role" | "recorded_by">) {
  const isVet = entry.author_role === "veterinarian";
  const who = entry.recorded_by
    ? `${entry.recorded_by.first_name} ${entry.recorded_by.last_name}`.trim()
    : null;
  return {
    isVet,
    label: isVet ? "Veterinarian-authored" : "Owner-entered",
    name: who ? (isVet ? `Dr. ${who}` : who) : null,
  };
}

/** A message that is safe and useful to show to a person. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Your session has expired. Please sign in again.";
    if (error.status === 403) return error.message;
    if (error.status === 404) return "We couldn’t find that. It may have been removed.";
    return error.message;
  }
  return "Something went wrong. Please try again.";
}
