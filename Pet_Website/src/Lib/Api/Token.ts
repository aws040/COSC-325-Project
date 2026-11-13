/** Where the login token lives in the browser. Whoever builds sign-in calls setAuthToken()
 *  after a successful login and clearAuthToken() on logout. */
const KEY = "fern_token";

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage can be blocked (private mode, strict settings)
  }
}

export function setAuthToken(token: string): void {
  try {
    localStorage.setItem(KEY, token);
  } catch {
    /* ignore: the user just won't stay logged in after a refresh */
  }
}

export function clearAuthToken(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
