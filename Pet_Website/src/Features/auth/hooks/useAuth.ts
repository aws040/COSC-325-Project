import type { AuthState, User } from "@/Features/auth/types/auth.types";

/**
 * DEV STUB: pretends "Amelia Park" is always logged in so the page layout can be
 * built and viewed before real login exists.
 *
 * The auth teammate should REPLACE THE BODY of this hook with the real thing (read the
 * token, call GET /users/me, return the user). Keep the return shape (AuthState)
 * the same and nothing else in the app has to change.
 */
const DEV_USER: User = {
  id: 1,
  email: "amelia@example.com",
  first_name: "Amelia",
  last_name: "Park",
  phone: null,
  is_veterinarian: false,
};

export function useAuth(): AuthState {
  return {
    user: DEV_USER,
    isLoading: false,
    logout: () => console.info("logout() called (dev stub: nothing to do yet)"),
  };
}
