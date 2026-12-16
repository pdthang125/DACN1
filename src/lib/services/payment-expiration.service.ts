import { prisma } from "@/lib/prisma";

export async function expirePendingPayments(patientUserId?: string) {
  const cutoff = new Date();
  const payments = await prisma.payment.findMany({
    where: {
      status: { in: ["PENDING", "EXPIRED"] },
      expiresAt: { lte: cutoff },
      appointment: {
        status: "PENDING_PAYMENT",
        ...(patientUserId ? { patient: { managedById: patientUserId } } : {}),
      },
    },
    select: { id: true },
    orderBy: { expiresAt: "asc" },
    take: 100,
  });

  let expiredCount = 0;
  for (const { id } of payments) {
    const expired = await prisma.$transaction(async (tx) => {
      // Cùng thứ tự khóa payment -> appointment với webhook và hủy lịch.
      await tx.$queryRaw`SELECT id FROM payments WHERE id = ${id} FOR UPDATE`;
      const payment = await tx.payment.findUnique({
        where: { id },
        select: {
          status: true,
          expiresAt: true,
          appointmentId: true,
          appointment: { select: { status: true } },
        },
      });
      if (!payment || payment.expiresAt > cutoff ||
          !["PENDING", "EXPIRED"].includes(payment.status) ||
          payment.appointment.status !== "PENDING_PAYMENT") return false;

      await tx.payment.updateMany({
        where: { id, status: "PENDING", expiresAt: { lte: cutoff } },
        data: { status: "EXPIRED" },
      });
      const appointment = await tx.appointment.updateMany({
        where: { id: payment.appointmentId, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED" },
      });
      if (appointment.count === 0) {
        throw new Error("APPOINTMENT_STATUS_CHANGED_DURING_EXPIRATION");
      }
      return true;
    });
    if (expired) expiredCount++;
  }
  return expiredCount;
}

const expirationRuntime = globalThis as typeof globalThis & {
  paymentExpirationTimer?: ReturnType<typeof setInterval>;
  paymentExpirationRunning?: boolean;
};

export function startPaymentExpirationScheduler() {
  if (expirationRuntime.paymentExpirationTimer) return;
  async function tick() {
    if (expirationRuntime.paymentExpirationRunning) return;
    expirationRuntime.paymentExpirationRunning = true;
    try {
      const count = await expirePendingPayments();
      if (count > 0) console.info("[Payment expiration] Expired appointments", count);
    } catch (error) {
      console.error("[Payment expiration] Failed; will retry", error);
    } finally {
      expirationRuntime.paymentExpirationRunning = false;
    }
  }
  expirationRuntime.paymentExpirationTimer = setInterval(() => void tick(), 30_000);
  expirationRuntime.paymentExpirationTimer.unref();
  void tick();
}
