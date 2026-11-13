import { useEffect, useState } from "react";
import { getAssistantStatus } from "@/Features/Assistant/Api/AssistantApi";
import type { AssistantStatus } from "@/Features/Assistant/Types/Assistant.types";

/** Is the assistant switched on in the backend? */
export function useAssistantStatus() {
  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getAssistantStatus(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setStatus(result);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err : new Error("Request failed"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  return { status, error, isLoading };
}
