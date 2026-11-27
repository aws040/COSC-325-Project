import { useCallback, useEffect, useState } from "react";
import { listPets } from "@/Features/Pets/Api/PetsApi";
import type { Pet } from "@/Features/Pets/Types/Pet.types";
import { createAppointment } from "../Api/AppointmentsApi";
import type { AppointmentCreate } from "../Types/Appointment.types";

export function useScheduleAppointment() {
  const [pets, setPets] = useState<Pet[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    listPets({ page: 1, limit: 100 }, controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) setPets(page.data);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);

  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const schedule = useCallback((body: AppointmentCreate) => createAppointment(body), []);

  return { pets, error, isLoading, reload, schedule };
}