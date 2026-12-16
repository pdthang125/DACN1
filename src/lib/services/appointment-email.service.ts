import type { ComponentProps } from "react";
import AppointmentConfirmationEmail from "@/components/emails/AppointmentConfirmationEmail";
import { prisma } from "@/lib/prisma";
import { render, toPlainText } from "@react-email/render";
import { sendSmtpEmail } from "@/lib/smtp";

export async function sendAppointmentConfirmationEmail(
  userEmail: string,
  details: ComponentProps<typeof AppointmentConfirmationEmail>,
) {
  const html = await render(AppointmentConfirmationEmail(details));
  return sendSmtpEmail({
    to: userEmail,
    subject: `SmileCare — ${details.variant === "reminder" ? "Nhắc lịch khám" : "Xác nhận lịch khám"} ${details.appointmentTime}, ${details.appointmentDate}`,
    html,
    text: toPlainText(html),
  });
}

export async function sendAppointmentReminderEmail(
  userEmail: string,
  details: Omit<ComponentProps<typeof AppointmentConfirmationEmail>, "variant">,
) {
  return sendAppointmentConfirmationEmail(userEmail, { ...details, variant: "reminder" });
}

/** Gửi email xác nhận lịch hẹn sau khi đặt miễn phí hoặc thanh toán thành công. */
export async function sendConfirmedAppointmentEmail(appointmentId: string) {
  try {
    const appointment = await prisma.appointment.findUniqueOrThrow({
      where: { id: appointmentId },
      select: {
        startAt: true,
        endAt: true,
        patient: { select: { fullName: true, managedBy: { select: { email: true } } } },
        doctor: { select: { name: true } },
        service: { select: { name: true, price: true } },
        payment: { select: { amount: true, status: true } },
      },
    });
    const timeZone = "Asia/Ho_Chi_Minh";
    const durationMinutes =
      (appointment.endAt.getTime() - appointment.startAt.getTime()) / 60_000;
    const servicePrice = appointment.service?.price.toNumber() ?? null;
    const formattedPrice =
      servicePrice === null
        ? "—"
        : servicePrice === 0
          ? "Miễn phí"
          : servicePrice.toLocaleString("vi-VN", {
              style: "currency",
              currency: "VND",
            });

    await sendAppointmentConfirmationEmail(
      appointment.patient.managedBy.email,
      {
        patientName: appointment.patient.fullName,
        appointmentId,
        depositPaid: appointment.payment?.status === "PAID"
          ? appointment.payment.amount.toNumber().toLocaleString("vi-VN", {
              style: "currency", currency: "VND",
            })
          : undefined,
        doctorName: appointment.doctor.name,
        appointmentDate: appointment.startAt.toLocaleDateString("vi-VN", {
          timeZone,
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }),
        appointmentTime: appointment.startAt.toLocaleTimeString("vi-VN", {
          timeZone,
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        }),
        appointmentType: appointment.service?.name ?? "Khám nha khoa",
        duration: `${durationMinutes} phút`,
        price: formattedPrice,
      },
    );
  } catch (error) {
    console.error("Failed to send appointment confirmation email", appointmentId, error);
  }
}
