export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  is_veterinarian: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string; // 8 to 72 characters
  first_name: string;
  last_name: string;
  phone?: string | null;
}

/** What the rest of the app expects from the useAuth() hook. */
export interface AuthState {
  user: User | null;
  /** true while we are still finding out whether someone is logged in */
  isLoading: boolean;
  logout: () => void;
}
