import { useCallback, useEffect, useState } from "react";
import { getPet, listPets } from "../Api/PetsApi";
import type { Pet, PetCategory } from "../Types/Pet.types";
import type { Page } from "@/Shared/Types/Api.types";

export function usePets(page = 1, category?: PetCategory, limit = 12) {
  const [data, setData] = useState<Page<Pet> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setData(null);
    listPets({ page, limit, category }, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, category, limit, revision]);
  return { data, error, isLoading, reload };
}

export function usePet(id: number) {
  const [pet, setPet] = useState<Pet | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setPet(null);
    setError(null);
    setLoading(true);
    getPet(id, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setPet(value);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, revision]);
  return { pet, setPet, error, isLoading, reload };
}
