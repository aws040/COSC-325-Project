import { apiClient } from "@/Lib/Api/Clients";
import { ENDPOINTS } from "@/Lib/Api/Endpoints";
import type {
  AuthResponse,
  LoginRequest,
  Profile,
  RegisterRequest,
} from "@/Features/Auth/Types/Auth.types";

export const login = (body: LoginRequest) => apiClient.post<AuthResponse>(ENDPOINTS.auth.login, body);

export const register = (body: RegisterRequest) =>
  apiClient.post<AuthResponse>(ENDPOINTS.auth.register, body);

export const logout = () => apiClient.post<void>(ENDPOINTS.auth.logout);

/** Who owns the stored token? 401 means the token is missing, invalid or expired. */
export const getMe = (signal?: AbortSignal) => apiClient.get<Profile>(ENDPOINTS.me, undefined, signal);
