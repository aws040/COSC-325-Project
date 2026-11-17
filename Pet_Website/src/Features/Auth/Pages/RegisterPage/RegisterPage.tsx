import { useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { Spinner } from "@/Components/UI/Spinner";
import { ROUTES } from "@/Config/Routes";
import { AuthLayout } from "@/Features/Auth/Components/AuthLayout";
import styles from "@/Features/Auth/Components/AuthForm.module.css";
import {
  PASSWORD_MIN_LENGTH,
  REGISTER_FIELD_ORDER,
  toRegisterRequest,
  validateRegistration,
} from "@/Features/Auth/AuthValidation";
import type { RegisterFormErrors, RegisterFormValues } from "@/Features/Auth/AuthValidation";
import type { RegisterRequest } from "@/Features/Auth/Types/Auth.types";

export interface RegisterPageProps {
  onSubmit: (details: RegisterRequest) => Promise<void> | void;
  isSubmitting?: boolean;
  /** Banner message for the whole form, e.g. "That email is already registered." */
  error?: string | null;
  /** Messages from the server for individual fields. */
  fieldErrors?: RegisterFormErrors;
}

const EMPTY: RegisterFormValues = { firstName: "", lastName: "", email: "", phone: "", password: "" };

export function RegisterPage({ onSubmit, isSubmitting = false, error = null, fieldErrors = {} }: RegisterPageProps) {
  const [values, setValues] = useState<RegisterFormValues>(EMPTY);
  const [clientErrors, setClientErrors] = useState<RegisterFormErrors>({});

  // Problems found here come first; otherwise show what the server said.
  const errors: RegisterFormErrors = { ...fieldErrors, ...clientErrors };

  function change(field: keyof RegisterFormValues, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    if (clientErrors[field]) setClientErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateRegistration(values);
    setClientErrors(found);
    const firstProblem = REGISTER_FIELD_ORDER.find((field) => found[field]);
    if (firstProblem) {
      document.getElementById(`register-${firstProblem}`)?.focus();
      return;
    }
    await onSubmit(toRegisterRequest(values));
  }

  const describedBy = (field: keyof RegisterFormValues) => (errors[field] ? `register-${field}-error` : undefined);

  const fieldError = (field: keyof RegisterFormValues) =>
    errors[field] ? (
      <p id={`register-${field}-error`} className={styles.fieldError}>
        {errors[field]}
      </p>
    ) : null;

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Keep your pets’ care in one place. It only takes a minute."
      footer={
        <>
          Already have an account? <Link to={ROUTES.signIn}>Sign in</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {error && (
          <div className={styles.errorBanner} role="alert">
            {error}
          </div>
        )}

        <div className={styles.fieldRow}>
          <div className={styles.field}>
            <label htmlFor="register-firstName" className={styles.label}>
              First name
            </label>
            <input
              id="register-firstName"
              className={styles.input}
              autoComplete="given-name"
              maxLength={100}
              value={values.firstName}
              onChange={(e) => change("firstName", e.target.value)}
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={describedBy("firstName")}
              disabled={isSubmitting}
            />
            {fieldError("firstName")}
          </div>
          <div className={styles.field}>
            <label htmlFor="register-lastName" className={styles.label}>
              Last name
            </label>
            <input
              id="register-lastName"
              className={styles.input}
              autoComplete="family-name"
              maxLength={100}
              value={values.lastName}
              onChange={(e) => change("lastName", e.target.value)}
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={describedBy("lastName")}
              disabled={isSubmitting}
            />
            {fieldError("lastName")}
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="register-email" className={styles.label}>
            Email
          </label>
          <input
            id="register-email"
            type="email"
            className={styles.input}
            autoComplete="email"
            placeholder="you@example.com"
            maxLength={255}
            value={values.email}
            onChange={(e) => change("email", e.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={describedBy("email")}
            disabled={isSubmitting}
          />
          {fieldError("email")}
        </div>

        <div className={styles.field}>
          <label htmlFor="register-phone" className={styles.label}>
            Phone <span className={styles.optional}>· Optional</span>
          </label>
          <input
            id="register-phone"
            type="tel"
            className={styles.input}
            autoComplete="tel"
            maxLength={30}
            value={values.phone}
            onChange={(e) => change("phone", e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={describedBy("phone")}
            disabled={isSubmitting}
          />
          {fieldError("phone")}
        </div>

        <div className={styles.field}>
          <label htmlFor="register-password" className={styles.label}>
            Password
          </label>
          <input
            id="register-password"
            type="password"
            className={styles.input}
            autoComplete="new-password"
            value={values.password}
            onChange={(e) => change("password", e.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={[describedBy("password"), "register-password-hint"].filter(Boolean).join(" ")}
            disabled={isSubmitting}
          />
          <p id="register-password-hint" className={styles.hint}>
            At least {PASSWORD_MIN_LENGTH} characters.
          </p>
          {fieldError("password")}
        </div>

        <button type="submit" className={styles.submitButton} disabled={isSubmitting}>
          {isSubmitting ? (
            <span className={styles.loadingContent}>
              <Spinner size="sm" label="Creating your account" />
              <span>Creating your account...</span>
            </span>
          ) : (
            "Create account"
          )}
        </button>
      </form>
    </AuthLayout>
  );
}
