import { useCallback, useEffect, useState } from "react";
import { listPatients } from "@/Features/Patients/Api/PatientsApi";
import type { Pet } from "@/Features/Pets/Types/Pet.types";
import type { Page } from "@/Shared/Types/Api.types";

/** Loads one page of the veterinarian's patients. */
export function usePatients(page: number, limit: number) {
  const [data, setData] = useState<Page<Pet> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    listPatients({ page, limit }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err : new Error("Request failed"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [page, limit, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { data, isLoading, error, reload };
}
