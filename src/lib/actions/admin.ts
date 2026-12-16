"use server";

import { prisma } from "../prisma";
import { AppointmentStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/authz";
import { updateAppointmentStatusService } from "@/lib/services/appointments.service";

export async function getAdminStats() {
  await requireRole("ADMIN");

  try {
    const now = new Date();

    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    const [
      totalDoctors,
      activeDoctors,
      totalAppointments,
      completedAppointments,
      weeklyAppointments,
      todayAppointments,
    ] = await Promise.all([
      prisma.doctor.count(),

      prisma.doctor.count({
        where: { isActive: true },
      }),

      prisma.appointment.count(),

      prisma.appointment.count({
        where: { status: AppointmentStatus.COMPLETED },
      }),

      prisma.appointment.count({
        where: {
          startAt: {
            gte: sevenDaysAgo,
          },
        },
      }),

      prisma.appointment.count({
        where: {
          startAt: {
            gte: startOfToday,
            lte: endOfToday,
          },
        },
      }),
    ]);

    const completionRate =
      totalAppointments > 0
        ? Math.round((completedAppointments / totalAppointments) * 100)
        : 0;

    const activeDoctorRate =
      totalDoctors > 0
        ? Math.round((activeDoctors / totalDoctors) * 100)
        : 0;

    return {
      todayAppointments,
      totalDoctors,
      activeDoctors,
      totalAppointments,
      completedAppointments,
      weeklyAppointments,
      completionRate,
      activeDoctorRate,
    };
  } catch (error) {
    console.error("Error fetching admin stats:", error);

    return {
      todayAppointments: 0,
      totalDoctors: 0,
      activeDoctors: 0,
      totalAppointments: 0,
      completedAppointments: 0,
      weeklyAppointments: 0,
      completionRate: 0,
      activeDoctorRate: 0,
    };
  }
}

export async function updateAppointmentStatus(
  appointmentId: string,
  status: AppointmentStatus
) {
  // Ngoài try để lỗi phân quyền không bị nuốt.
  await requireRole("ADMIN");

  try {
    await updateAppointmentStatusService(appointmentId, status);

    revalidatePath("/dashboard/admin");

    return {
      success: true as const,
    };
  } catch (error) {
    console.error("Error updating appointment:", error);

    return {
      success: false as const,
      error: error instanceof Error ? error.message : "UNKNOWN_ERROR",
    };
  }
}