export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  is_veterinarian: boolean;
}

export interface VetProfile {
  clinic_name: string | null;
  license_number: string | null;
  specialty: string | null;
  bio: string | null;
}

/** What GET /users/me returns: the user plus a few extras. */
export interface Profile extends User {
  veterinarian_profile: VetProfile | null;
  pet_count: number;
  created_at: string;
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

/** What useAuth() gives every part of the app. */
export interface AuthState {
  /** The logged-in person, or null if nobody is logged in. */
  user: User | null;
  /** true while we are still finding out who owns the stored token */
  isLoading: boolean;
  /** Set when the server couldn't be reached or failed. Not set when someone simply isn't logged in. */
  error: Error | null;
  /** Throw ApiError on failure (wrong password, email taken, ...) so the form can show it. */
  login: (credentials: LoginRequest) => Promise<void>;
  register: (details: RegisterRequest) => Promise<void>;
  logout: () => void;
  /** Ask the server again who we are, e.g. after becoming a veterinarian. */
  refreshUser: () => void;
}
