/** Shape of every list endpoint: { data, page, limit, total }. */
export interface Page<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
}

/** Shape of every error response from the API. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    /** Per-field messages for validation errors, e.g. { name: "required" } */
    fields?: Record<string, string>;
  };
}
