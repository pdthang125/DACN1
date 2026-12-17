"use server";

import type { RefundStatus } from "@prisma/client";
import {
  listRefundsService,
  updateRefundStatusService,
} from "@/lib/services/refunds.service";

export async function getRefunds() {
  return listRefundsService();
}

export async function updateRefundStatus(input: {
  paymentId: string;
  expectedStatus: RefundStatus;
  nextStatus: RefundStatus;
  note?: string;
}) {
  // Next.js che thông điệp lỗi ở production nên trả về mã lỗi.
  try {
    await updateRefundStatusService(input);
    return { ok: true as const };
  } catch (error) {
    console.error("Failed to update refund status:", error);
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "UNKNOWN_ERROR",
    };
  }
}
