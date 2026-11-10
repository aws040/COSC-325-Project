import type { User } from "@/Features/auth/types/auth.types";

type NameParts = Pick<User, "first_name" | "last_name">;

export function getFullName(user: NameParts): string {
  return `${user.first_name} ${user.last_name}`.trim();
}

/** "Amelia Park" -> "AP" */
export function getInitials(user: NameParts): string {
  const first = user.first_name.trim().charAt(0);
  const last = user.last_name.trim().charAt(0);
  return (first + last).toUpperCase();
}
