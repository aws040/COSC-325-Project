import { useCallback, useEffect, useState } from "react";
import { getAppointment, listAppointments } from "../Api/AppointmentsApi";
import type { Appointment, AppointmentListParams } from "../Types/Appointment.types";
import type { Page } from "@/Shared/Types/Api.types";

export function useAppointments(params: AppointmentListParams = {}) {
  const [data, setData] = useState<Page<Appointment> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setData(null);
    listAppointments(params, controller.signal)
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
  }, [JSON.stringify(params), revision]);

  return { data, error, isLoading, reload };
}

export function useAppointment(id: number) {
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((n) => n + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setAppointment(null);
    setError(null);
    setLoading(true);
    getAppointment(id, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setAppointment(value);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, revision]);

  return { appointment, setAppointment, error, isLoading, reload };
}
