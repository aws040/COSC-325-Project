import { useCallback, useEffect, useState } from "react";
import {
  completeCareTask,
  createCareTask,
  deleteCareTask,
  listCareTasks,
  updateCareTask,
} from "../Api/CareTasksApi";
import type {
  CareTask,
  CareTaskCreate,
  CareTaskUpdate,
} from "../Types/CareTask.types";
import type { Page } from "@/Shared/Types/Api.types";

interface UseCareTasksParams {
  petId: number;
  completed?: boolean;
  page: number;
  limit: number;
}

/** Fetch one pet's tasks. Mutations throw for the form/row to handle and reload on success. */
export function useCareTasks({
  petId,
  completed,
  page,
  limit,
}: UseCareTasksParams) {
  const [data, setData] = useState<Page<CareTask> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError(null);
    setIsLoading(true);
    listCareTasks(petId, { completed, page, limit }, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted)
          setError(
            err instanceof Error ? err : new Error("Couldn’t load care tasks."),
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [petId, completed, page, limit, revision]);

  const reload = useCallback(() => {
    setIsLoading(true);
    setRevision((value) => value + 1);
  }, []);

  const createTask = useCallback(
    async (body: CareTaskCreate) => {
      const task = await createCareTask(petId, body);
      reload();
      return task;
    },
    [petId, reload],
  );

  const updateTask = useCallback(
    async (taskId: number, body: CareTaskUpdate) => {
      const task = await updateCareTask(petId, taskId, body);
      reload();
      return task;
    },
    [petId, reload],
  );

  const completeTask = useCallback(
    async (taskId: number) => {
      const task = await completeCareTask(petId, taskId);
      reload();
      return task;
    },
    [petId, reload],
  );

  const removeTask = useCallback(
    async (taskId: number) => {
      await deleteCareTask(petId, taskId);
      reload();
    },
    [petId, reload],
  );

  return {
    data,
    error,
    isLoading,
    reload,
    createTask,
    updateTask,
    completeTask,
    removeTask,
  };
}
