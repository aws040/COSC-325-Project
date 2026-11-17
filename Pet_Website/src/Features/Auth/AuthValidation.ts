import type { RegisterRequest } from "@/Features/Auth/Types/Auth.types";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72; // the server hashes passwords with bcrypt, which reads at most 72 bytes

export interface RegisterFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
}

export type RegisterField = keyof RegisterFormValues;
export type RegisterFormErrors = Partial<Record<RegisterField, string>>;

/** Order the fields appear on screen, so the first problem can be focused. */
export const REGISTER_FIELD_ORDER: RegisterField[] = ["firstName", "lastName", "email", "phone", "password"];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistration(values: RegisterFormValues): RegisterFormErrors {
  const errors: RegisterFormErrors = {};
  if (!values.firstName.trim()) errors.firstName = "Enter your first name.";
  else if (values.firstName.trim().length > 100) errors.firstName = "That name is too long.";
  if (!values.lastName.trim()) errors.lastName = "Enter your last name.";
  else if (values.lastName.trim().length > 100) errors.lastName = "That name is too long.";

  const email = values.email.trim();
  if (!email) errors.email = "Enter your email address.";
  else if (!EMAIL_PATTERN.test(email) || email.length > 255) errors.email = "Enter a valid email address.";

  if (values.phone.trim().length > 30) errors.phone = "That phone number is too long.";

  if (values.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  } else if (new TextEncoder().encode(values.password).length > PASSWORD_MAX_BYTES) {
    errors.password = "That password is too long. Use 72 characters or fewer.";
  }
  return errors;
}

export function toRegisterRequest(values: RegisterFormValues): RegisterRequest {
  return {
    email: values.email.trim(),
    password: values.password,
    first_name: values.firstName.trim(),
    last_name: values.lastName.trim(),
    phone: values.phone.trim() || null,
  };
}

const API_TO_FORM: Record<string, RegisterField> = {
  first_name: "firstName",
  last_name: "lastName",
  email: "email",
  phone: "phone",
  password: "password",
};

/** The API names fields first_name, last_name, ...; the form calls them firstName, lastName, ... */
export function mapServerFields(fields: Record<string, string>): RegisterFormErrors {
  const mapped: RegisterFormErrors = {};
  for (const [apiName, message] of Object.entries(fields)) {
    const formName = API_TO_FORM[apiName];
    if (formName) mapped[formName] = message;
  }
  return mapped;
}
