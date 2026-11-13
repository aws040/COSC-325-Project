/** Base URL for API calls. In development Vite proxies "/api" to the Python backend. */
export const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? "/api/v1";
