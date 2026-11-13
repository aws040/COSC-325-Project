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
