import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import * as authApi from "@/Features/Auth/Api/AuthApi";
import type { AuthState, LoginRequest, RegisterRequest, User } from "@/Features/Auth/Types/Auth.types";
import { ApiError } from "@/Lib/Api/Clients";
import { setUnauthorizedHandler } from "@/Lib/Api/Interceptors";
import { clearAuthToken, getAuthToken, setAuthToken } from "@/Lib/Api/Token";
import { AuthContext } from "./AuthContext";

/**
 * Keeps track of who is logged in. On startup it asks the server who owns the stored token
 * (GET /users/me), so the name, role and sidebar always match the real account.
 * Wrap the whole app in it (see src/App.tsx).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Only "loading" if there is a token to check; no token means nobody is logged in.
  const [isLoading, setIsLoading] = useState<boolean>(() => getAuthToken() !== null);
  const [error, setError] = useState<Error | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Any 401 from the server (token expired, account deleted) logs the person out.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuthToken();
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (getAuthToken() === null) {
      setUser(null);
      setError(null); // nobody to look up, so any earlier error no longer applies
      setIsLoading(false);
      return;
    }
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    authApi
      .getMe(controller.signal)
      .then((profile) => {
        if (!controller.signal.aborted) setUser(profile);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          clearAuthToken(); // the stored token isn't valid any more
          setUser(null);
        } else {
          // Server down or broken: keep the token and let the person retry.
          setError(err instanceof Error ? err : new Error("Something went wrong."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  // Sign-in and sign-up THROW on failure (wrong password, email taken, ...) so the form can show
  // the message. They must not touch `error`, which means "couldn't reach the server".
  const login = useCallback(async (credentials: LoginRequest) => {
    const result = await authApi.login(credentials);
    setAuthToken(result.token);
    setError(null);
    setUser(result.user);
  }, []);

  const register = useCallback(async (details: RegisterRequest) => {
    const result = await authApi.register(details);
    setAuthToken(result.token);
    setError(null);
    setUser(result.user);
  }, []);

  const logout = useCallback(() => {
    authApi.logout().catch(() => undefined); // best effort: tokens simply expire on their own
    clearAuthToken();
    setUser(null);
    setError(null);
  }, []);

  const refreshUser = useCallback(() => setReloadKey((key) => key + 1), []);

  const value = useMemo<AuthState>(
    () => ({ user, isLoading, error, login, register, logout, refreshUser }),
    [user, isLoading, error, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
