import { createContext } from "react";
import type { AuthState } from "@/Features/Auth/Types/Auth.types";

export const AuthContext = createContext<AuthState | null>(null);
