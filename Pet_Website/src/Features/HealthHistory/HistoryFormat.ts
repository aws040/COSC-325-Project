import { ApiError } from "@/Lib/Api/Clients";
import { capitalizeName, describeAge, formatVetName } from "@/Lib/Utils/PetFormat";
import type { HistoryEntry } from "@/Features/HealthHistory/Types/History.types";

// Re-exported so existing imports keep working; the code now lives in lib/utils/PetFormat.ts.
export { describeAge };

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

/** The label under each entry: "Owner-entered · Amelia Park" or "Veterinarian-authored · Dr. Elena Rivera". */
export function describeAuthor(entry: Pick<HistoryEntry, "author_role" | "recorded_by">) {
  const isVet = entry.author_role === "veterinarian";
  const recorded = entry.recorded_by;
  const name = recorded
    ? (isVet ? formatVetName(recorded.first_name, recorded.last_name) : capitalizeName(`${recorded.first_name} ${recorded.last_name}`))
    : null;
  return {
    isVet,
    label: isVet ? "Veterinarian-authored" : "Owner-entered",
    name,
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
