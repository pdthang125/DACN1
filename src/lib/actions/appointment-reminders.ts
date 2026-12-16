"use server";

import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";

export async function getNextPatientAppointment() {
  const user = await requireUser();
  if (user.role !== "PATIENT") return null;
  const now = new Date();
  const appointment = await prisma.appointment.findFirst({
    where: {
      patient: { managedById: user.id },
      startAt: { gt: now },
      status: "CONFIRMED",
    },
    orderBy: { startAt: "asc" },
    select: {
      id: true,
      startAt: true,
      status: true,
      doctor: { select: { name: true } },
    },
  });
  return appointment && {
    ...appointment,
    startAt: appointment.startAt.toISOString(),
  };
}
