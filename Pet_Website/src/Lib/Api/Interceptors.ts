/**
 * Hook for "the server says you're not logged in (401)".
 * Does nothing until the auth feature registers a handler, e.g. in the auth provider:
 *
 *     setUnauthorizedHandler(() => { clearAuthToken(); navigate(ROUTES.signIn); });
 */
type Handler = () => void;

let unauthorizedHandler: Handler | null = null;

export function setUnauthorizedHandler(handler: Handler | null): void {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized(): void {
  unauthorizedHandler?.();
}
