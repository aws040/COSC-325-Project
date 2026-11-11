import { useCallback, useEffect, useState } from "react";
import {
  createHistoryEntry,
  deleteHistoryEntry,
  listHistory,
  updateHistoryEntry,
} from "@/Features/health-history/api/historyApi";
import type {
  EntryType,
  HistoryCreate,
  HistoryEntry,
  HistoryUpdate,
} from "@/Features/health-history/types/history.types";
import type { Page } from "@/Shared/types/api.types";

interface UseHistoryParams {
  petId: number;
  entryType?: EntryType;
  sort?: "-entry_date" | "entry_date";
  page: number;
  limit: number;
}

/**
 * Loads one page of a pet's history and offers add / edit / delete. After each change it
 * reloads the list. Errors from add / edit / delete are thrown so the caller can show them.
 */
export function useHistory({ petId, entryType, sort = "-entry_date", page, limit }: UseHistoryParams) {
  const [data, setData] = useState<Page<HistoryEntry> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    listHistory(petId, { page, limit, entry_type: entryType, sort }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return; // a newer request replaced this one
        setError(err instanceof Error ? err : new Error("Request failed"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [petId, entryType, sort, page, limit, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const createEntry = useCallback(
    async (body: HistoryCreate) => {
      const entry = await createHistoryEntry(petId, body);
      reload();
      return entry;
    },
    [petId, reload],
  );

  const updateEntry = useCallback(
    async (entryId: number, body: HistoryUpdate) => {
      const entry = await updateHistoryEntry(entryId, body);
      reload();
      return entry;
    },
    [reload],
  );

  const removeEntry = useCallback(
    async (entryId: number) => {
      await deleteHistoryEntry(entryId);
      reload();
    },
    [reload],
  );

  return { data, isLoading, error, reload, createEntry, updateEntry, removeEntry };
}
