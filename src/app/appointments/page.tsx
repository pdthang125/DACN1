"use client";

import BookingConfirmationStep, {
  type BookingFormData,
} from "@/components/appointments/BookingConfirmationStep";
import DoctorSelectionStep from "@/components/appointments/DoctorSelectionStep";
import ProgressSteps from "@/components/appointments/ProgressSteps";
import TimeSelectionStep from "@/components/appointments/TimeSelectionStep";
import Navbar from "@/components/Navbar";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  useBookAppointment,
  useCancelAppointment,
  useUserAppointments,
} from "@/hooks/use-appointment";
import { useActiveServices } from "@/hooks/use-services";
import type { BookAppointmentRequest } from "@/lib/services/appointments.service";
import type { AppointmentStatus } from "@prisma/client";
import { format } from "date-fns";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarIcon, ClockIcon, ShieldCheckIcon, Loader2, XCircle } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import {
  CANCELLATION_REASON_MAX_LENGTH,
  PATIENT_CANCELLATION_MIN_HOURS,
  PATIENT_CANCELLATION_MIN_MS,
} from "@/lib/constants/appointments";

const CANCEL_ERROR_MESSAGES: Record<string, string> = {
  CANCELLATION_DEADLINE_PASSED: `Chỉ có thể tự hủy trước giờ khám ${PATIENT_CANCELLATION_MIN_HOURS} giờ. Vui lòng liên hệ phòng khám.`,
  INVALID_APPOINTMENT_STATUS_TRANSITION: "Lịch hẹn đã thay đổi trạng thái, không thể hủy.",
  APPOINTMENT_STATUS_CHANGED_CONCURRENTLY: "Lịch hẹn vừa được cập nhật, vui lòng thử lại.",
  PAYMENT_STATUS_CHANGED: "Thanh toán vừa được ghi nhận, lịch hẹn đã chuyển sang đã xác nhận.",
  FORBIDDEN: "Bạn không có quyền hủy lịch hẹn này.",
};

const REFUND_STATUS_LABELS: Record<string, string> = {
  PENDING: "Tiền cọc đang chờ phòng khám hoàn lại",
  PROCESSING: "Phòng khám đang xử lý hoàn cọc",
  SUCCEEDED: "Đã hoàn cọc",
  FAILED: "Hoàn cọc gặp lỗi, vui lòng liên hệ phòng khám",
};

type CancelCheck =
  | { allowed: true; expectedStatus: "PENDING_PAYMENT" | "CONFIRMED" }
  | { allowed: false; reason?: string };

function getCancelCheck(
  appointment: { displayStatus: string; startAt: Date | string },
  now: number,
): CancelCheck {
  if (appointment.displayStatus === "PENDING_PAYMENT") {
    return { allowed: true, expectedStatus: "PENDING_PAYMENT" };
  }
  if (appointment.displayStatus === "CONFIRMED") {
    const msUntilStart = new Date(appointment.startAt).getTime() - now;
    if (msUntilStart >= PATIENT_CANCELLATION_MIN_MS) {
      return { allowed: true, expectedStatus: "CONFIRMED" };
    }
    if (msUntilStart > 0) {
      return {
        allowed: false,
        reason: `Đã quá hạn tự hủy (trước giờ khám ${PATIENT_CANCELLATION_MIN_HOURS} giờ). Vui lòng liên hệ phòng khám nếu cần hủy.`,
      };
    }
  }
  return { allowed: false };
}

const appointmentFilters = [
  { value: "ALL", label: "Tất cả" },
  { value: "PENDING_PAYMENT", label: "Chờ thanh toán" },
  { value: "EXPIRED", label: "Hết hạn thanh toán" },
  { value: "CONFIRMED", label: "Đã xác nhận" },
  { value: "CANCELLED", label: "Đã hủy" },
  { value: "COMPLETED", label: "Đã hoàn thành" },
] as const;

function displayedAppointmentStatus(
  appointment: {
    status: AppointmentStatus;
    paymentExpired: boolean;
    paymentExpiresAt?: string | null;
    payment: { expiresAt?: string | null } | null;
  },
  now: number,
) {
  const expiresAt = appointment.paymentExpiresAt ?? appointment.payment?.expiresAt;
  if (appointment.status === "PENDING_PAYMENT" &&
      (appointment.paymentExpired || (expiresAt && new Date(expiresAt).getTime() <= now))) {
    return "EXPIRED";
  }
  return appointment.status;
}

function PaymentExpiryCountdown({ expiresAt, now }: { expiresAt?: string | null; now: number }) {
  if (!expiresAt) return null;
  const seconds = Math.ceil((new Date(expiresAt).getTime() - now) / 1000);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  const countdown = [
    ...(hours > 0 ? [String(hours).padStart(2, "0")] : []),
    String(minutes).padStart(2, "0"),
    String(remainingSeconds).padStart(2, "0"),
  ].join(":");

  return (
    <div className={`mt-4 flex items-center justify-between gap-3 rounded-xl border p-4 ${seconds <= 120
      ? "border-red-200 bg-red-50 text-red-800"
      : "border-amber-200 bg-amber-50 text-amber-900"}`}>
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold">
          <ClockIcon className="size-4" />
          Thời gian thanh toán còn lại
        </p>
        <p className="mt-1 text-xs">Lịch hẹn hết hạn nếu chưa thanh toán.</p>
      </div>
      <span
        role="timer"
        aria-label="Thời gian còn lại để thanh toán"
        aria-live="off"
        className="shrink-0 text-2xl font-bold tabular-nums"
      >
        {countdown}
      </span>
    </div>
  );
}

function AppointmentsPage() {
  const [now, setNow] = useState(() => Date.now());
  const [appointmentFilter, setAppointmentFilter] =
    useState<(typeof appointmentFilters)[number]["value"]>("ALL");
  const [selectedDentistId, setSelectedDentistId] = useState<string | null>(
    null,
  );
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");

  const [selectedServiceId, setSelectedServiceId] = useState("");

  const {
    data: services = [] } = useActiveServices();
  const selectedService = services.find((service) => service.id === selectedServiceId);

  const [currentStep, setCurrentStep] = useState(1);

  const bookAppointmentMutation = useBookAppointment();
  const cancelAppointmentMutation = useCancelAppointment();
  const [cancelAppointmentId, setCancelAppointmentId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const { data: userAppointments = [], refetch: refetchAppointments } = useUserAppointments();
  const hasPendingAppointments = userAppointments.some((appointment) => appointment.status === "PENDING_PAYMENT");
  useEffect(() => {
    if (!hasPendingAppointments) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasPendingAppointments]);
  const displayedAppointments = userAppointments.map((appointment) => ({
    ...appointment,
    displayStatus: displayedAppointmentStatus(appointment, now),
  }));
  const filteredAppointments = displayedAppointments.filter(
    (appointment) => appointmentFilter === "ALL" || appointment.displayStatus === appointmentFilter,
  );
  const appointmentToCancel = displayedAppointments.find(
    (appointment) => appointment.id === cancelAppointmentId,
  );

  const cancelCheckForDialog = appointmentToCancel
    ? getCancelCheck(appointmentToCancel, now)
    : null;

  function closeCancelDialog() {
    setCancelAppointmentId(null);
    setCancelReason("");
  }

  async function handleCancelAppointment() {
    if (!cancelAppointmentId || cancelAppointmentMutation.isPending) return;
    const check = appointmentToCancel
      ? getCancelCheck(
          {
            ...appointmentToCancel,
            displayStatus: displayedAppointmentStatus(appointmentToCancel, Date.now()),
          },
          Date.now(),
        )
      : null;
    if (!check?.allowed) {
      closeCancelDialog();
      toast.info(
        (check && "reason" in check && check.reason) ||
          "Lịch hẹn không còn ở trạng thái có thể hủy.",
      );
      return;
    }
    const wasPaid = check.expectedStatus === "CONFIRMED" && appointmentToCancel?.depositPaid;
    try {
      await cancelAppointmentMutation.mutateAsync({
        appointmentId: cancelAppointmentId,
        expectedStatus: check.expectedStatus,
        cancellationReason: cancelReason.trim() || "Bệnh nhân không còn nhu cầu đặt lịch",
      });
      closeCancelDialog();
      toast.success(
        wasPaid
          ? "Đã hủy lịch hẹn. Tiền cọc sẽ được phòng khám hoàn lại."
          : "Đã hủy lịch hẹn.",
      );
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      toast.error(CANCEL_ERROR_MESSAGES[code] ?? "Không thể hủy lịch. Vui lòng thử lại.");
      await refetchAppointments();
      closeCancelDialog();
    }
  }
  const handleBookingConfirm = async (formData: BookingFormData) => {
    if (
      !selectedDentistId ||
      !selectedDate ||
      !selectedTime ||
      !selectedServiceId
    ) {
      toast.error("Vui lòng chọn bác sĩ, ngày, giờ và dịch vụ");
      return;
    }

    if (
      !formData.patient.fullName.trim() ||
      !formData.patient.dateOfBirth ||
      !formData.appointment.symptom.trim()
    ) {
      toast.error("Vui lòng nhập đầy đủ thông tin bắt buộc");
      return;
    }

    if (!selectedService) {
      handleUnavailableService();
      return;
    }

    const request: BookAppointmentRequest = {
      doctorId: selectedDentistId,
      date: selectedDate,
      time: selectedTime,
      serviceId: selectedServiceId,
      patient: {
        ...formData.patient,
        fullName: formData.patient.fullName.trim(),
      },
      symptom: formData.appointment.symptom.trim(),
      notes: formData.appointment.notes?.trim() || undefined,
      phoneNumber: formData.patient.phone?.trim() || undefined,
    };

    try {
      const result = await bookAppointmentMutation.mutateAsync(request);
      if (!result.ok) {
        if (result.code === "SERVICE_NOT_AVAILABLE") {
          handleUnavailableService();
        } else if (result.code === "PATIENT_TIME_CONFLICT") {
          toast.error("Bệnh nhân này đã có lịch hẹn khác trùng khung giờ. Vui lòng chọn giờ khác.");
          setSelectedTime("");
          setCurrentStep(2);
        } else {
          // Giờ không còn trống: quay lại bước chọn giờ.
          toast.error(
            result.code === "SLOT_ALREADY_BOOKED"
              ? "Khung giờ này vừa có người đặt. Vui lòng chọn giờ khác."
              : "Khung giờ này không còn khả dụng. Vui lòng chọn giờ khác.",
          );
          setSelectedTime("");
          setCurrentStep(2);
        }
        return;
      }
      if (result.appointment.status === "CONFIRMED" || !result.appointment.payment) {
        toast.success("Đặt lịch thành công! Lịch hẹn của bạn đã được xác nhận.");
      } else {
        toast.info("Lịch đang chờ đặt cọc. Quét mã QR trong Lịch hẹn của bạn.");
      }

      setSelectedDentistId(null);
      setSelectedDate("");
      setSelectedTime("");
      setSelectedServiceId("");
      setCurrentStep(1);
    } catch (error) {
      toast.error(
        `Lỗi đặt lịch: ${error instanceof Error ? error.message : "Không xác định"
        }`,
      );
    }
  };

  function handleUnavailableService() {
    toast.error("Dịch vụ đã chọn không còn khả dụng. Vui lòng chọn lại.");
    setSelectedServiceId("");
    setSelectedTime("");
    setCurrentStep(2);
  }

  const handleSelectDentist = (dentistId: string) => {
    setSelectedDentistId(dentistId);
    setSelectedDate("");
    setSelectedTime("");
    setSelectedServiceId("");
  };

  return (
    <div className="min-h-screen bg-[#f8faff] text-slate-900">
      <Navbar tone="light" />

      {/* HEADER */}
      <div className="relative overflow-hidden bg-[#eef2ff] px-6 pb-24 pt-28 sm:pt-32">
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle, #c7d2fe 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        <div className="absolute -right-24 -top-24 size-96 rounded-full bg-blue-200/40 blur-3xl" />
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-[#f8faff] to-transparent" />

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/70 px-3 py-1.5 text-xs font-semibold text-blue-700">
                <CalendarIcon className="size-3" />
                Hệ thống đặt lịch thông minh
              </div>

              <h1 className="text-4xl font-bold leading-tight tracking-[-0.04em] text-[#101b46] md:text-5xl">
                Đặt lịch <span className="text-[#2547e8]">khám nha khoa</span>
              </h1>

              <p className="max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
                Lựa chọn bác sĩ giỏi và khung giờ phù hợp nhất với bạn.
              </p>
            </div>

            <div className="flex w-fit items-center gap-6 rounded-2xl border border-blue-100 bg-white/85 p-5 shadow-sm shadow-blue-900/5">
              <div className="flex flex-col items-center gap-1 border-r border-blue-100 pr-6">
                <span className="text-xs font-semibold text-slate-500">
                  Bác sĩ
                </span>

                <span className="text-2xl font-bold text-[#2547e8]">15+</span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <span className="text-xs font-semibold text-slate-500">
                  Hài lòng
                </span>

                <span className="text-2xl font-bold text-[#2547e8]">99%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN */}
      <div className="max-w-7xl mx-auto px-6 -mt-12 relative z-20 pb-20">
        <div className="rounded-[2rem] border border-blue-100 bg-white p-5 shadow-[0_16px_60px_-20px_rgba(37,71,232,0.2)] sm:p-8 md:p-12">
          <ProgressSteps currentStep={currentStep} />

          <div className="mt-4">
            {currentStep === 1 && (
              <DoctorSelectionStep
                selectedDentistId={selectedDentistId}
                onContinue={() => setCurrentStep(2)}
                onSelectDentist={handleSelectDentist}
              />
            )}

            {currentStep === 2 && selectedDentistId && (
              <TimeSelectionStep
                selectedDentistId={selectedDentistId}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
                selectedServiceId={selectedService?.id ?? ""}
                services={services}
                onBack={() => setCurrentStep(1)}
                onContinue={() => setCurrentStep(3)}
                onDateChange={setSelectedDate}
                onTimeChange={setSelectedTime}
                onServiceChange={(serviceId) => {
                  if (serviceId === selectedServiceId) return;
                  setSelectedServiceId(serviceId);
                  setSelectedTime("");
                }}
              />
            )}

            {currentStep === 3 && selectedDentistId && (
              <BookingConfirmationStep
                selectedDentistId={selectedDentistId}
                selectedDate={selectedDate}
                selectedTime={selectedTime}
                selectedType={selectedServiceId}
                services={services}
                isBooking={bookAppointmentMutation.isPending}
                onBack={() => setCurrentStep(2)}
                onModify={() => setCurrentStep(2)}
                onConfirm={handleBookingConfirm}
              />
            )}
          </div>
        </div>

        {/* APPOINTMENTS */}
        {userAppointments.length > 0 && (
          <div className="mt-16">
            <div className="flex items-center gap-3 mb-8">
              <div className="size-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-200">
                <ClockIcon className="size-5 text-white" />
              </div>

              <div>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                  Lịch hẹn của bạn
                </h2>

                <p className="text-sm text-slate-500 font-medium">
                  Theo dõi các buổi khám sắp tới
                </p>
              </div>
            </div>

            <div
              role="group"
              aria-label="Lọc trạng thái lịch hẹn"
              className="mb-6 flex flex-wrap gap-2"
            >
              {appointmentFilters.map((filter) => {
                const count = filter.value === "ALL"
                  ? userAppointments.length
                  : displayedAppointments.filter((appointment) => appointment.displayStatus === filter.value).length;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    aria-pressed={appointmentFilter === filter.value}
                    onClick={() => setAppointmentFilter(filter.value)}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${appointmentFilter === filter.value
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50"}`}
                  >
                    {filter.label}
                    <span className={`rounded-full px-2 py-0.5 text-xs ${appointmentFilter === filter.value ? "bg-white/20" : "bg-slate-100"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            {filteredAppointments.length === 0 && (
              <div role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
                Không có lịch hẹn {appointmentFilters.find((filter) => filter.value === appointmentFilter)?.label.toLowerCase()}.
              </div>
            )}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredAppointments.map((appointment) => (
                <div
                  key={appointment.id}
                  className="group bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-xl hover:shadow-blue-100 transition-all duration-300 hover:-translate-y-1"
                >
                  <div className="flex items-center gap-4 mb-6">
                    <div className="size-14 rounded-2xl overflow-hidden border-2 border-blue-50 shadow-md">
                      <img
                        src={
                          appointment.doctorImageUrl ||
                          "https://github.com/shadcn.png"
                        }
                        alt={appointment.doctorName}
                        className="size-full object-cover"
                      />
                    </div>

                    <div>
                      <p className="font-black text-slate-900 text-base">
                        {appointment.doctorName}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 bg-slate-50 rounded-2xl p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-400 font-medium">
                        Ngày khám
                      </span>

                      <span className="text-slate-900 font-black">
                        {format(new Date(appointment.date), "dd/MM/yyyy")}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-400 font-medium">
                        Giờ khám
                      </span>

                      <span className="text-blue-600 font-black">
                        {appointment.time}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center gap-2 text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full w-fit">
                    <ShieldCheckIcon className="size-3" />
                    {({
                      PENDING_PAYMENT: "Chờ đặt cọc",
                      CONFIRMED: "Đã xác nhận",
                      IN_PROGRESS: "Đang khám",
                      COMPLETED: "Đã hoàn thành",
                      CANCELLED: "Đã hủy",
                      NO_SHOW: "Không đến",
                      RESCHEDULE_PENDING: "Chờ đổi lịch",
                      EXPIRED: "Hết hạn thanh toán"
                    }[appointment.displayStatus])}
                  </div>
                  {appointment.displayStatus === "PENDING_PAYMENT" && (
                      <PaymentExpiryCountdown
                        expiresAt={appointment.paymentExpiresAt ?? appointment.payment?.expiresAt}
                        now={now}
                      />
                    )}
                  {appointment.displayStatus === "PENDING_PAYMENT" && appointment.payment && (
                    <section className="mt-4 space-y-2">
                      <p className="text-sm font-semibold">
                        Tiền cọc: {Number(appointment.payment.amount).toLocaleString("vi-VN")} ₫
                      </p>
                      <img
                        src={appointment.payment.qrUrl}
                        alt="Mã VietQR thanh toán tiền cọc"
                        width={220}
                        height={220}
                        className="mx-auto block max-w-full"
                      />
                    </section>
                  )}
                  {(() => {
                    const cancelCheck = getCancelCheck(appointment, now);
                    if (cancelCheck.allowed) {
                      return (
                        <div className="mt-5 border-t border-slate-100 pt-4">
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full rounded-xl border-red-200 text-red-700 hover:border-red-300 hover:bg-red-50 hover:text-red-800"
                            disabled={cancelAppointmentMutation.isPending}
                            onClick={() => setCancelAppointmentId(appointment.id)}
                          >
                            <XCircle className="mr-2 size-4" />
                            Hủy lịch hẹn
                          </Button>
                          <p className="mt-2 text-center text-xs text-slate-500">
                            {cancelCheck.expectedStatus === "CONFIRMED"
                              ? `Có thể tự hủy trước giờ khám ${PATIENT_CANCELLATION_MIN_HOURS} giờ.`
                              : "Hủy nếu bạn không còn nhu cầu đặt lịch."}
                          </p>
                        </div>
                      );
                    }
                    if (cancelCheck.reason) {
                      return (
                        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                          {cancelCheck.reason}
                        </p>
                      );
                    }
                    return null;
                  })()}
                  {appointment.status === "CANCELLED" && (
                    <div className="mt-4 space-y-2 text-xs">
                      {appointment.cancellationReason && (
                        <p className="text-slate-500">
                          Lý do hủy: {appointment.cancellationReason}
                        </p>
                      )}
                      {appointment.refundStatus && (
                        <p className={`rounded-xl px-3 py-2 font-semibold ${appointment.refundStatus === "SUCCEEDED"
                          ? "bg-emerald-50 text-emerald-700"
                          : appointment.refundStatus === "FAILED"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-800"}`}>
                          {REFUND_STATUS_LABELS[appointment.refundStatus]}
                          {appointment.depositAmount != null &&
                            ` (${appointment.depositAmount.toLocaleString("vi-VN")} ₫)`}
                        </p>
                      )}
                    </div>
                  )}
                  {appointment.status === "COMPLETED" && (
                    <Link
                      href={`/medical-history#${appointment.id}`}
                      className="mt-5 block rounded-xl border border-blue-200 px-4 py-3 text-center text-sm font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      Xem kết quả khám & đơn thuốc
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <AlertDialog
        open={!!cancelCheckForDialog?.allowed}
        onOpenChange={(open) => {
          if (!open && !cancelAppointmentMutation.isPending) closeCancelDialog();
        }}
      >
        <AlertDialogContent className="gap-0 overflow-hidden rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl sm:max-w-[480px]">
          <div className="px-6 pb-6 pt-7 sm:px-8 sm:pt-8">
            <div className="mb-5 flex size-14 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-600">
              <XCircle className="size-7" aria-hidden="true" />
            </div>
            <AlertDialogHeader className="gap-3 text-left">
              <AlertDialogTitle className="text-2xl font-bold tracking-tight text-slate-900">
                Bạn muốn hủy lịch hẹn?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm leading-6 text-slate-500">
                {cancelCheckForDialog?.allowed && cancelCheckForDialog.expectedStatus === "CONFIRMED"
                  ? appointmentToCancel?.depositPaid
                    ? `Lịch hẹn sẽ được hủy và khung giờ được giải phóng. Tiền cọc${appointmentToCancel.depositAmount != null ? ` ${appointmentToCancel.depositAmount.toLocaleString("vi-VN")} ₫` : ""} sẽ được phòng khám hoàn lại; bạn có thể theo dõi trạng thái hoàn cọc tại đây.`
                    : "Lịch hẹn sẽ được hủy và khung giờ được giải phóng."
                  : "Lịch hẹn chưa thanh toán sẽ được hủy và khung giờ được giải phóng. Bạn có thể đặt một lịch mới khi có nhu cầu."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {appointmentToCancel && (
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <img
                    src={appointmentToCancel.doctorImageUrl || "/doctor/doctor1.png"}
                    alt=""
                    className="size-11 rounded-xl border border-white object-cover"
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">Lịch hẹn với bác sĩ</p>
                    <p className="mt-0.5 font-semibold text-slate-900">{appointmentToCancel.doctorName}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-200 pt-3 text-sm font-medium text-slate-700">
                  <span className="flex items-center gap-2">
                    <CalendarIcon className="size-4 text-slate-400" aria-hidden="true" />
                    {format(new Date(appointmentToCancel.date), "dd/MM/yyyy")}
                  </span>
                  <span className="flex items-center gap-2">
                    <ClockIcon className="size-4 text-slate-400" aria-hidden="true" />
                    {appointmentToCancel.time}
                  </span>
                </div>
              </div>
            )}
            <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="cancel-reason">
              Lý do hủy <span className="font-normal text-slate-400">(không bắt buộc)</span>
            </label>
            <Textarea
              id="cancel-reason"
              value={cancelReason}
              maxLength={CANCELLATION_REASON_MAX_LENGTH}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Ví dụ: Bận việc đột xuất"
              disabled={cancelAppointmentMutation.isPending}
              className="mt-2 min-h-20 rounded-xl"
            />
          </div>
          <AlertDialogFooter className="border-t border-slate-100 bg-slate-50 px-6 py-5 sm:px-8">
            <AlertDialogCancel
              className="h-11 flex-1 rounded-xl border-slate-300 bg-white font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:bg-white dark:text-slate-700 dark:hover:bg-slate-100"
              disabled={cancelAppointmentMutation.isPending}
            >
              Giữ lịch hẹn
            </AlertDialogCancel>
            <Button
              variant="destructive"
              className="h-11 flex-1 rounded-xl bg-red-600 font-semibold text-white hover:bg-red-700 focus-visible:ring-red-200 dark:bg-red-600 dark:hover:bg-red-700"
              disabled={cancelAppointmentMutation.isPending}
              onClick={() => void handleCancelAppointment()}
            >
              {cancelAppointmentMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              {cancelAppointmentMutation.isPending ? "Đang hủy…" : "Xác nhận hủy"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default AppointmentsPage;
