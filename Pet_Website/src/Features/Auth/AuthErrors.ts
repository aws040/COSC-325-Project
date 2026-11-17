import { ApiError } from "@/Lib/Api/Clients";

export interface AuthErrorInfo {
  /** Short message for the banner at the top of the form. */
  message: string;
  /** Messages for individual fields, keyed by the API's field names (first_name, email, ...). */
  fields: Record<string, string>;
}

/** Turns a failed sign-in or sign-up into something friendly and safe to show. */
export function describeAuthError(error: unknown): AuthErrorInfo {
  if (error instanceof ApiError) {
    const fields = { ...(error.fields ?? {}) };
    if (error.code === "EMAIL_TAKEN") {
      fields.email = "That email is already registered. Try signing in instead.";
      return { message: "That email is already registered.", fields };
    }
    if (error.status === 401) return { message: "Incorrect email or password.", fields: {} };
    if (error.status === 400 && Object.keys(fields).length > 0) {
      return { message: "Please fix the highlighted fields.", fields };
    }
    return { message: error.message, fields };
  }
  return { message: "Something went wrong. Please try again.", fields: {} };
}
