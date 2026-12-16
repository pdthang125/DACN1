import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";

const recordInput = z.object({
  appointmentId: z.string().trim().min(1),
  diagnosis: z.string().trim().min(1).max(10000),
  treatment: z.string().trim().min(1).max(10000),
  prescription: z.string().trim().max(10000).optional(),
  doctorNotes: z.string().trim().max(10000).optional(),
  followUpDate: z.string().optional(),
  expectedUpdatedAt: z.string().datetime().nullable(),
  complete: z.boolean().default(false),
});

export type SaveMedicalRecordInput = z.input<typeof recordInput>;

function followUpDate(value?: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new Error("INVALID_FOLLOW_UP_DATE");
  const date = new Date(value + "T00:00:00.000Z");
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("INVALID_FOLLOW_UP_DATE");
  }
  return date;
}

export async function getDoctorMedicalRecordService(appointmentId: string) {
  const user = await requireRole("DOCTOR");
  const appointment = await prisma.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: user.id } },
    select: { status: true, medicalRecord: true },
  });
  if (!appointment) throw new Error("FORBIDDEN");
  if (!["IN_PROGRESS", "COMPLETED"].includes(appointment.status)) {
    throw new Error("APPOINTMENT_NOT_READY_FOR_RECORD");
  }
  const record = appointment.medicalRecord;
  return {
    status: appointment.status,
    record: record && {
      diagnosis: record.diagnosis,
      treatment: record.treatment,
      prescription: record.prescription ?? "",
      doctorNotes: record.doctorNotes ?? "",
      followUpDate: record.followUpDate?.toISOString().slice(0, 10) ?? "",
      updatedAt: record.updatedAt.toISOString(),
    },
  };
}

export async function saveMedicalRecordService(input: SaveMedicalRecordInput) {
  const user = await requireRole("DOCTOR");
  const parsed = recordInput.safeParse(input);
  if (!parsed.success) throw new Error("MEDICAL_RECORD_INPUT_INVALID");
  const values = parsed.data;
  const followUp = followUpDate(values.followUpDate);

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${values.appointmentId} FOR UPDATE`;
    const appointment = await tx.appointment.findUnique({
      where: { id: values.appointmentId },
      select: {
        status: true,
        startAt: true,
        doctor: { select: { userId: true } },
        medicalRecord: { select: { updatedAt: true } },
      },
    });
    if (!appointment || appointment.doctor.userId !== user.id)
      throw new Error("FORBIDDEN");
    if (
      !["IN_PROGRESS", "COMPLETED"].includes(appointment.status) ||
      (values.complete && appointment.status !== "IN_PROGRESS")
    ) {
      throw new Error("APPOINTMENT_NOT_READY_FOR_RECORD");
    }
    const appointmentDay = appointment.startAt.toLocaleDateString("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
    });
    if (values.followUpDate && values.followUpDate < appointmentDay) {
      throw new Error("INVALID_FOLLOW_UP_DATE");
    }
    const updatedAt =
      appointment.medicalRecord?.updatedAt.toISOString() ?? null;
    if (updatedAt !== values.expectedUpdatedAt)
      throw new Error("MEDICAL_RECORD_CHANGED");

    const data = {
      diagnosis: values.diagnosis,
      treatment: values.treatment,
      prescription: values.prescription || null,
      doctorNotes: values.doctorNotes || null,
      followUpDate: followUp,
    };
    const record = await tx.medicalRecord.upsert({
      where: { appointmentId: values.appointmentId },
      create: { appointmentId: values.appointmentId, ...data },
      update: data,
    });
    if (values.complete) {
      await tx.appointment.update({
        where: { id: values.appointmentId },
        data: { status: "COMPLETED" },
      });
    }
    await tx.auditLog.create({
      data: {
        userId: user.id,
        action: values.complete
          ? "COMPLETE_APPOINTMENT_WITH_RECORD"
          : "SAVE_MEDICAL_RECORD",
        entityType: "MedicalRecord",
        entityId: record.id,
        details: { appointmentId: values.appointmentId },
      },
    });
    return { updatedAt: record.updatedAt.toISOString() };
  });
}

export async function getPatientMedicalHistoryService() {
  const user = await requireRole("PATIENT");
  return prisma.appointment.findMany({
    where: { patient: { managedById: user.id }, status: "COMPLETED" },
    orderBy: { startAt: "desc" },
    select: {
      id: true,
      startAt: true,
      patient: { select: { id: true, fullName: true } },
      doctor: { select: { name: true } },
      service: { select: { name: true } },
      medicalRecord: {
        select: {
          diagnosis: true,
          treatment: true,
          prescription: true,
          followUpDate: true,
          updatedAt: true,
        },
      },
    },
  });
}
