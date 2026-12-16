import "server-only";
import type { RefundStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";
import { formatDateYYYYMMDD, formatTimeHHmm } from "./appointments.service";
import {
  REFUND_NOTE_MAX_LENGTH,
  REFUND_NOTE_REQUIRED,
  REFUND_TRANSITIONS,
} from "@/lib/constants/refunds";

export async function listRefundsService() {
  await requireRole("ADMIN");

  const payments = await prisma.payment.findMany({
    where: { refundStatus: { not: null } },
    orderBy: { refundRequestedAt: "asc" },
    include: {
      appointment: {
        select: {
          id: true,
          startAt: true,
          cancelledAt: true,
          cancelledByRole: true,
          cancellationReason: true,
          patient: {
            select: {
              fullName: true,
              phone: true,
              managedBy: { select: { email: true, phone: true } },
            },
          },
          doctor: { select: { name: true } },
          service: { select: { name: true } },
        },
      },
      transactions: {
        where: { isMatched: true },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { referenceCode: true, transactionDate: true, sepayTransactionId: true },
      },
    },
  });

  return payments.map((payment) => {
    const { appointment } = payment;
    const transaction = payment.transactions[0];
    return {
      id: payment.id,
      paymentCode: payment.paymentCode,
      amount: payment.amount.toNumber(),
      paidAt: payment.paidAt,
      refundStatus: payment.refundStatus as RefundStatus,
      refundRequestedAt: payment.refundRequestedAt,
      refundedAt: payment.refundedAt,
      refundNote: payment.refundNote,
      originalTransaction: transaction
        ? {
            referenceCode: transaction.referenceCode,
            sepayTransactionId: transaction.sepayTransactionId,
            transactionDate: transaction.transactionDate,
          }
        : null,
      appointment: {
        id: appointment.id,
        date: formatDateYYYYMMDD(appointment.startAt),
        time: formatTimeHHmm(appointment.startAt),
        cancelledAt: appointment.cancelledAt,
        cancelledByRole: appointment.cancelledByRole,
        cancellationReason: appointment.cancellationReason,
        doctorName: appointment.doctor.name,
        serviceName: appointment.service?.name ?? null,
      },
      patient: {
        fullName: appointment.patient.fullName,
        phone: appointment.patient.phone ?? appointment.patient.managedBy.phone,
        email: appointment.patient.managedBy.email,
      },
    };
  });
}

export type RefundListItem = Awaited<ReturnType<typeof listRefundsService>>[number];

export async function updateRefundStatusService(input: {
  paymentId: string;
  expectedStatus: RefundStatus;
  nextStatus: RefundStatus;
  note?: string;
}) {
  const admin = await requireRole("ADMIN");

  if (!REFUND_TRANSITIONS[input.expectedStatus]?.includes(input.nextStatus)) {
    throw new Error("INVALID_REFUND_STATUS_TRANSITION");
  }

  const note = input.note?.trim().slice(0, REFUND_NOTE_MAX_LENGTH) || null;
  if (REFUND_NOTE_REQUIRED.includes(input.nextStatus) && !note) {
    throw new Error("REFUND_NOTE_REQUIRED");
  }

  await prisma.$transaction(async (tx) => {
    const now = new Date();
    const result = await tx.payment.updateMany({
      // Chống hai admin cập nhật cùng lúc.
      where: { id: input.paymentId, refundStatus: input.expectedStatus },
      data: {
        refundStatus: input.nextStatus,
        ...(note !== null ? { refundNote: note } : {}),
        ...(input.nextStatus === "SUCCEEDED"
          ? { status: "REFUNDED", refundedAt: now }
          : {}),
      },
    });
    if (result.count === 0) throw new Error("REFUND_STATUS_CHANGED_CONCURRENTLY");

    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: input.paymentId },
      select: {
        amount: true,
        appointment: {
          select: {
            id: true,
            startAt: true,
            patient: { select: { managedById: true } },
          },
        },
      },
    });

    await tx.auditLog.create({
      data: {
        userId: admin.id,
        action: "REFUND_STATUS_UPDATED",
        entityType: "Payment",
        entityId: input.paymentId,
        details: { from: input.expectedStatus, to: input.nextStatus, note },
      },
    });

    if (input.nextStatus === "SUCCEEDED" || input.nextStatus === "FAILED") {
      const amount = payment.amount.toNumber().toLocaleString("vi-VN");
      const when = `${formatTimeHHmm(payment.appointment.startAt)} ngày ${formatDateYYYYMMDD(payment.appointment.startAt)}`;
      await tx.notification.create({
        data: {
          userId: payment.appointment.patient.managedById,
          type: "SYSTEM",
          link: "/appointments",
          ...(input.nextStatus === "SUCCEEDED"
            ? {
                title: "Đã hoàn tiền cọc",
                message: `Phòng khám đã hoàn ${amount} ₫ tiền cọc của lịch hẹn lúc ${when}. Mã giao dịch: ${note}.`,
              }
            : {
                title: "Hoàn tiền cọc chưa thành công",
                message: `Hoàn ${amount} ₫ tiền cọc của lịch hẹn lúc ${when} chưa thành công: ${note}. Phòng khám sẽ liên hệ với bạn.`,
              }),
        },
      });
    }
  });
}
