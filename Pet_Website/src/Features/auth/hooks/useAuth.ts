import { useContext } from "react";
// @ts-ignore
import { AuthContext } from "@/Features/Auth/Context/AuthContext";
import type { AuthState } from "@/Features/Auth/Types/Auth.types";

/** Who is logged in, plus login / register / logout. Must be used inside <AuthProvider>. */
export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider> (see src/App.tsx).");
  return context;
}
