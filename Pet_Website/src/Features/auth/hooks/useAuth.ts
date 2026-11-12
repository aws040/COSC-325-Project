import { useContext } from "react";
import { AuthContext } from "@/Features/auth/context/AuthContext";
import type { AuthState } from "@/Features/auth/types/auth.types";

/** Who is logged in, plus login / register / logout. Must be used inside <AuthProvider>. */
export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider> (see src/App.tsx).");
  return context;
}
