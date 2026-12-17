import { prisma } from "@/lib/prisma";
import { sendAppointmentReminderEmail } from "@/lib/services/appointment-email.service";
import { createSmtpMailer } from "@/lib/smtp";

export async function sendDueAppointmentReminders() {
  const minutes = Number(process.env.APPOINTMENT_REMINDER_MINUTES ?? 720);
  if (!Number.isSafeInteger(minutes) || minutes <= 0) {
    throw new Error("APPOINTMENT_REMINDER_MINUTES_INVALID");
  }
  const now = new Date();
  const appointments = await prisma.appointment.findMany({
    where: {
      status: "CONFIRMED",
      reminded12h: false,
      startAt: { gt: now, lte: new Date(now.getTime() + minutes * 60_000) },
    },
    select: { id: true },
    orderBy: { startAt: "asc" },
    take: 50,
  });

  if (appointments.length === 0) return;
  // Phát hiện thiếu cấu hình trước khi đánh dấu bất kỳ lịch nào.
  createSmtpMailer();

  for (const { id } of appointments) {
    try {
      // Đánh dấu trước khi gửi, không thử lại: SMTP có thể đã nhận thư rồi mới mất kết nối.
      const claimed = await prisma.appointment.updateMany({
        where: {
          id,
          status: "CONFIRMED",
          reminded12h: false,
          startAt: {
            gt: new Date(),
            lte: new Date(Date.now() + minutes * 60_000),
          },
        },
        data: { reminded12h: true },
      });
      if (claimed.count === 0) continue;

      await prisma.$transaction(async (tx) => {
        // Hủy lịch và gửi nhắc được tuần tự hóa trên cùng bản ghi.
        await tx.$queryRaw`SELECT id FROM appointments WHERE id = ${id} FOR UPDATE`;
        const appointment = await tx.appointment.findUniqueOrThrow({
          where: { id },
          include: {
            doctor: { select: { name: true } },
            patient: { select: { fullName: true, managedBy: { select: { email: true } } } },
            service: { select: { name: true, price: true } },
          },
        });
        const sendAt = new Date();
        if (appointment.status !== "CONFIRMED" ||
            appointment.startAt <= sendAt ||
            appointment.startAt.getTime() > sendAt.getTime() + minutes * 60_000) return;

        await sendAppointmentReminderEmail(appointment.patient.managedBy.email, {
          patientName: appointment.patient.fullName,
          appointmentId: appointment.id,
          doctorName: appointment.doctor.name,
          appointmentDate: appointment.startAt.toLocaleDateString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric",
          }),
          appointmentTime: appointment.startAt.toLocaleTimeString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
          }),
          appointmentType: appointment.service?.name ?? "Khám nha khoa",
          duration: `${(appointment.endAt.getTime() - appointment.startAt.getTime()) / 60_000} phút`,
          price: appointment.service
            ? appointment.service.price.toNumber() === 0
              ? "Miễn phí"
              : appointment.service.price.toNumber().toLocaleString("vi-VN", {
                  style: "currency", currency: "VND",
                })
            : "—",
        });
      }, { timeout: 60_000 });
    } catch (error) {
      console.error("Appointment reminder failed; claimed reminders require manual review before retry", id, error);
    }
  }
}

const reminderRuntime = globalThis as typeof globalThis & {
  appointmentReminderTimer?: ReturnType<typeof setInterval>;
  appointmentReminderRunning?: boolean;
};

export function startAppointmentReminderScheduler() {
  if (reminderRuntime.appointmentReminderTimer) return;
  async function tick() {
    if (reminderRuntime.appointmentReminderRunning) return;
    reminderRuntime.appointmentReminderRunning = true;
    try {
      await sendDueAppointmentReminders();
    } catch (error) {
      console.error("Appointment reminder scheduler failed", error);
    } finally {
      reminderRuntime.appointmentReminderRunning = false;
    }
  }
  reminderRuntime.appointmentReminderTimer = setInterval(() => void tick(), 30_000);
  reminderRuntime.appointmentReminderTimer.unref();
  void tick();
}
