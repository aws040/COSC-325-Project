import { useEffect, useState } from "react";
import { getPetForHistory } from "@/Features/health-history/api/historyApi";
import type { Pet } from "@/Features/pets/types/pet.types";

/** Loads the pet shown in the history page header. */
export function usePetSummary(petId: number) {
  const [pet, setPet] = useState<Pet | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);
    setPet(null);

    getPetForHistory(petId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPet(result);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err : new Error("Request failed"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [petId]);

  return { pet, error, isLoading };
}
