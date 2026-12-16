/** Thời gian tối thiểu trước giờ khám để bệnh nhân tự hủy lịch đã cọc. */
export const PATIENT_CANCELLATION_MIN_HOURS = 24;

export const PATIENT_CANCELLATION_MIN_MS =
  PATIENT_CANCELLATION_MIN_HOURS * 60 * 60 * 1000;

export const CANCELLATION_REASON_MAX_LENGTH = 500;
