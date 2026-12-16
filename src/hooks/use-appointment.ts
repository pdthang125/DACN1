
"use client";

import {
  bookAppointment,
  getAppointments,
  getBookedTimeSlots,
  getDoctorAvailableSlots,
  getUserAppointments,
  cancelAppointment,
  startAppointment,
  completeAppointment,
  markAppointmentNoShow,
} from "@/lib/actions/appointments";
import { AppointmentStatus } from "@prisma/client";
import { updateAppointmentStatus } from "@/lib/actions/admin";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

export const appointmentKeys = {
  all: ["getAppointments"] as const,
  user: ["getUserAppointments"] as const,
  doctorSlots: (doctorId: string, date: string, serviceId?: string) =>
    ["getDoctorAvailableSlots", doctorId, date, serviceId || ""] as const,
  bookedTimeSlots: (doctorId: string, date: string, serviceId?: string) =>
    ["getBookedTimeSlots", doctorId, date, serviceId || ""] as const,
};

export function useGetAppointments() {
  return useQuery({
    queryKey: appointmentKeys.all,
    queryFn: () => getAppointments(),
  });
}

export function useUpdateAppointmentStatus() {
  const invalidateAppointments = useInvalidateAppointments();

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: AppointmentStatus;
    }) => {
      const result = await updateAppointmentStatus(id, status);

      if (!result.success) {
        throw new Error(result.error);
      }

      return result;
    },
    onSuccess: invalidateAppointments,
    onError: (error) => {
      console.error("Failed to update appointment status:", error);
    },
  });
}

export function useDoctorAvailableSlots(
  doctorId: string,
  date: string,
  serviceId?: string,
) {
  return useQuery({
    queryKey: appointmentKeys.doctorSlots(doctorId, date, serviceId),
    queryFn: () => getDoctorAvailableSlots(doctorId, date, serviceId),
    enabled: Boolean(doctorId && date),
  });
}

// Giữ để tương thích ngược.
export function useBookedTimeSlots(
  doctorId: string,
  date: string,
  serviceId?: string,
) {
  return useQuery({
    queryKey: appointmentKeys.bookedTimeSlots(doctorId, date, serviceId),
    queryFn: () => getBookedTimeSlots(doctorId, date, serviceId),
    enabled: Boolean(doctorId && date),
  });
}

export function useUserAppointments() {
  return useQuery({
    queryKey: appointmentKeys.user,
    queryFn: getUserAppointments,
    refetchInterval: ({ state }) =>
      state.data?.some((appointment) => appointment.payment != null)
        ? 5_000
        : false,
  });
}

function useInvalidateAppointments() {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["own-doctor-schedule"],
      }),
      queryClient.invalidateQueries({
        queryKey: appointmentKeys.all,
      }),
      queryClient.invalidateQueries({
        queryKey: appointmentKeys.user,
      }),
      queryClient.invalidateQueries({
        queryKey: ["getDoctorAvailableSlots"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["getBookedTimeSlots"],
      }),
    ]);
  };
}

export function useBookAppointment() {
  const invalidateAppointments = useInvalidateAppointments();

  return useMutation({
    mutationFn: bookAppointment,
    // Tải lại cả khi thất bại để cập nhật giờ trống.
    onSuccess: () => invalidateAppointments(),
    onError: (error) => {
      console.error("Failed to book appointment:", error);
    },
  });
}

export function useCancelAppointment() {
  const invalidateAppointments = useInvalidateAppointments();

  return useMutation({
    mutationFn: async (input: Parameters<typeof cancelAppointment>[0]) => {
      const result = await cancelAppointment(input);
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onSuccess: invalidateAppointments,
    onError: (error) => {
      console.error("Failed to cancel appointment:", error);
    },
  });
}

export function useStartAppointment() {
  const invalidateAppointments = useInvalidateAppointments();

  return useMutation({
    mutationFn: startAppointment,
    onSuccess: invalidateAppointments,
    onError: (error) => {
      console.error("Failed to start appointment:", error);
    },
  });
}

export function useCompleteAppointment() {
  const invalidateAppointments = useInvalidateAppointments();

  return useMutation({
    mutationFn: completeAppointment,
    onSuccess: invalidateAppointments,
    onError: (error) => {
      console.error("Failed to complete appointment:", error);
    },
  });
}

export function useMarkAppointmentNoShow() {
  const invalidateAppointments = useInvalidateAppointments();

  return useMutation({
    mutationFn: markAppointmentNoShow,
    onSuccess: invalidateAppointments,
    onError: (error) => {
      console.error("Failed to mark appointment as no-show:", error);
    },
  });
}
