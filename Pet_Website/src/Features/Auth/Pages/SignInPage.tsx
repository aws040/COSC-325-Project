import React, { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Spinner } from '@/Components/UI/Spinner';
import { ROUTES } from '@/Config/Routes';
import { AuthLayout } from '@/Features/Auth/Components/AuthLayout';
import styles from '@/Features/Auth/Components/AuthForm.module.css';

export interface SigninCredentials {
  email: string;
  password: string;
}

export interface SigninFormProps {
  onSubmit: (credentials: SigninCredentials) => Promise<void> | void;
  isLoading?: boolean;
  error?: string | null;
}

export const SignInPage: React.FC<SigninFormProps> = ({
  onSubmit,
  isLoading = false,
  error = null,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setValidationError(null);

    if (!email.trim() || !password) {
      setValidationError('Email and password are required.');
      return;
    }

    await onSubmit({ email: email.trim(), password });
  };

  const displayError = validationError || error;

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see your pets, appointments and messages."
      footer={
        <>
          New to Fern? <Link to={ROUTES.register}>Create an account</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {displayError && (
          <div className={styles.errorBanner} role="alert">
            {displayError}
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor="signin-email" className={styles.label}>
            Email
          </label>
          <input
            id="signin-email"
            type="email"
            autoComplete="email"
            className={styles.input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            disabled={isLoading}
            required
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="signin-password" className={styles.label}>
            Password
          </label>
          <input
            id="signin-password"
            type="password"
            autoComplete="current-password"
            className={styles.input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            disabled={isLoading}
            required
          />
        </div>

        <button type="submit" className={styles.submitButton} disabled={isLoading}>
          {isLoading ? (
            <span className={styles.loadingContent}>
              <Spinner size="sm" label="Signing in" />
              <span>Signing in...</span>
            </span>
          ) : (
            'Sign In'
          )}
        </button>
      </form>
    </AuthLayout>
  );
};
