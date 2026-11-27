import type { Age } from "@/Features/Pets/Types/Pet.types";

/** { years: 3, months: 7 } -> "3 years old". Under a year -> "7 months old". */
export function describeAge(age: Age | null): string | null {
  if (!age) return null;
  if (age.years >= 1) return `${age.years} ${age.years === 1 ? "year" : "years"} old`;
  return `${age.months} ${age.months === 1 ? "month" : "months"} old`;
}

/** "Sex" shown to people: "female" -> "Female", "unknown" -> null (nothing to show). */
export function describeSex(sex: string): string | null {
  return sex === "unknown" ? null : sex.charAt(0).toUpperCase() + sex.slice(1);
}

/** Capitalize the first letter of each word in a name: "luna" -> "Luna", "max power" -> "Max Power". */
export function capitalizeName(name: string | null | undefined): string {
  if (!name) return "";
  return name.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Format a vet's display name with "Dr." prefix: "jane smith" -> "Dr. Jane Smith". */
export function formatVetName(first: string | null | undefined, last: string | null | undefined): string {
  const f = capitalizeName(first);
  const l = capitalizeName(last);
  if (f && l) return `Dr. ${f} ${l}`;
  if (f) return `Dr. ${f}`;
  if (l) return `Dr. ${l}`;
  return "Dr.";
}
