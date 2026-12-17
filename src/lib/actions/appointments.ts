
"use server";

import {
  getAppointmentsService,
  getUserAppointmentsService,
  getBookedTimeSlotsService,
  getDoctorAvailableTimeSlotsService,
  bookAppointmentService,
  cancelAppointmentService,
  startAppointmentService,
  completeAppointmentService,
  markAppointmentNoShowService,
  getUserAppointmentStatsService,
} from "@/lib/services/appointments.service";

import type {
  BookAppointmentRequest,
  AvailableTimeSlot,
} from "@/lib/services/appointments.service";

export async function getAppointments() {
  return getAppointmentsService();
}

export async function getUserAppointments() {
  return getUserAppointmentsService();
}

export async function getUserAppointmentStats() {
  return getUserAppointmentStatsService();
}

export async function getDoctorAvailableSlots(
  doctorId: string,
  date: string,
  serviceId?: string,
): Promise<AvailableTimeSlot[]> {
  return getDoctorAvailableTimeSlotsService(doctorId, date, serviceId);
}

export async function getBookedTimeSlots(
  doctorId: string,
  date: string,
  serviceId?: string,
) {
  return getBookedTimeSlotsService(doctorId, date, serviceId);
}

const BOOKING_ERROR_CODE_LIST = [
  "SERVICE_NOT_AVAILABLE",
  "SLOT_ALREADY_BOOKED",
  "SLOT_NOT_AVAILABLE",
  "PATIENT_TIME_CONFLICT",
  "DOCTOR_NOT_AVAILABLE",
  "APPOINTMENT_MUST_BE_IN_FUTURE",
] as const;
type BookingErrorCode = (typeof BOOKING_ERROR_CODE_LIST)[number];
const BOOKING_ERROR_CODES = new Set<string>(BOOKING_ERROR_CODE_LIST);

export async function bookAppointment(input: BookAppointmentRequest) {
  try {
    const appointment = await bookAppointmentService(input);
    return { ok: true, appointment } as const;
  } catch (error) {
    // Next.js che thông điệp lỗi ở production nên trả về mã lỗi.
    if (error instanceof Error && BOOKING_ERROR_CODES.has(error.message)) {
      return { ok: false, code: error.message as BookingErrorCode } as const;
    }
    throw error;
  }
}

export async function cancelAppointment(input: {
  appointmentId: string;
  cancellationReason?: string;
  expectedStatus?: "CONFIRMED" | "PENDING_PAYMENT";
}) {
  // Next.js che thông điệp lỗi ở production nên trả về mã lỗi.
  try {
    await cancelAppointmentService(input);
    return { ok: true as const };
  } catch (error) {
    console.error("Failed to cancel appointment:", error);
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "UNKNOWN_ERROR",
    };
  }
}

export async function startAppointment(appointmentId: string) {
  return startAppointmentService(appointmentId);
}

export async function completeAppointment(appointmentId: string) {
  return completeAppointmentService(appointmentId);
}

export async function markAppointmentNoShow(appointmentId: string) {
  return markAppointmentNoShowService(appointmentId);
}
