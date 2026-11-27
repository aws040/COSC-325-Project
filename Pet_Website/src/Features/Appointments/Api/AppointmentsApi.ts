import { apiClient } from "@/Lib/Api/Clients";
import { ENDPOINTS } from "@/Lib/Api/Endpoints";
import type { Page } from "@/Shared/Types/Api.types";
import type {
  Appointment,
  AppointmentCreate,
  AppointmentListParams,
  AppointmentStatus,
} from "../Types/Appointment.types";

export const listAppointments = (
  params: AppointmentListParams = {},
  signal?: AbortSignal,
) =>
  apiClient.get<Page<Appointment>>(ENDPOINTS.appointments, params, signal);

export const getAppointment = (id: number, signal?: AbortSignal) =>
  apiClient.get<Appointment>(ENDPOINTS.appointment(id), undefined, signal);

export const createAppointment = (body: AppointmentCreate) =>
  apiClient.post<Appointment>(ENDPOINTS.appointments, body);

export const updateAppointmentStatus = (id: number, status: AppointmentStatus) =>
  apiClient.patch<Appointment>(ENDPOINTS.appointment(id), { status });
