import type { RefundStatus } from "@prisma/client";

export const REFUND_NOTE_MAX_LENGTH = 500;

/** Các bước chuyển trạng thái hoàn cọc được phép. SUCCEEDED là trạng thái cuối. */
export const REFUND_TRANSITIONS: Record<RefundStatus, RefundStatus[]> = {
  PENDING: ["PROCESSING", "SUCCEEDED", "FAILED"],
  PROCESSING: ["SUCCEEDED", "FAILED"],
  FAILED: ["PROCESSING", "SUCCEEDED"],
  SUCCEEDED: [],
};

/** Hoàn thành cần mã giao dịch, thất bại cần lý do. */
export const REFUND_NOTE_REQUIRED: RefundStatus[] = ["SUCCEEDED", "FAILED"];
