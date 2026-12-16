"use client";

import { useState } from "react";
import type { AppointmentStatus } from "@prisma/client";
import { Loader2, Stethoscope, UserRoundX } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  useStartAppointment,
  useMarkAppointmentNoShow,
} from "@/hooks/use-appointment";
import { Button } from "@/components/ui/button";
import DoctorMedicalRecordDialog from "./DoctorMedicalRecordDialog";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Props {
  appointmentId: string;
  patientName: string;
  startAt: Date | string;
  status: AppointmentStatus;
  now: number;
}

const actions = {
  start: {
    title: "Tiếp nhận và bắt đầu khám?",
    description:
      "Xác nhận bệnh nhân đã có mặt và bác sĩ bắt đầu buổi khám. Lịch hẹn sẽ chuyển sang Đang khám.",
    button: "Bắt đầu khám",
    success: "Đã tiếp nhận bệnh nhân và bắt đầu khám.",
  },
  noShow: {
    title: "Xác nhận bệnh nhân không đến?",
    description:
      "Chỉ xác nhận khi đã kiểm tra bệnh nhân chưa có mặt. Lịch hẹn sẽ chuyển sang Không đến.",
    button: "Xác nhận không đến",
    success: "Đã đánh dấu bệnh nhân không đến.",
  },
};

export default function DoctorAppointmentActions({
  appointmentId,
  patientName,
  startAt,
  status,
  now,
}: Props) {
  const [action, setAction] = useState<keyof typeof actions | null>(null);
  const start = useStartAppointment();
  const noShow = useMarkAppointmentNoShow();
  const client = useQueryClient();
  const pending = start.isPending || noShow.isPending;
  const canStart = status === "CONFIRMED";
  const canComplete = status === "IN_PROGRESS";
  const canMarkNoShow = canStart && new Date(startAt).getTime() <= now;
  const allowed =
    action === "start" ? canStart : action === "noShow" && canMarkNoShow;

  async function confirm() {
    if (!action || pending || !allowed) return;
    try {
      if (action === "start") await start.mutateAsync(appointmentId);
      else await noShow.mutateAsync(appointmentId);
      toast.success(actions[action].success);
      setAction(null);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      toast.error(
        code === "APPOINTMENT_NOT_STARTED_YET"
          ? "Chưa đến giờ hẹn để đánh dấu không đến."
          : code === "FORBIDDEN"
            ? "Bạn không có quyền cập nhật lịch hẹn này."
            : "Không thể cập nhật. Vui lòng kiểm tra lại trạng thái lịch hẹn.",
      );
      setAction(null);
      await client.invalidateQueries({ queryKey: ["own-doctor-schedule"] });
    }
  }

  if (!canStart && !canComplete && status !== "COMPLETED") return null;

  return (
    <div className="flex w-full flex-wrap justify-end gap-2 border-t border-slate-200/70 pt-3">
      {canStart && (
        <Button
          size="sm"
          className="rounded-lg bg-blue-700 text-white hover:bg-blue-800"
          disabled={pending}
          onClick={() => setAction("start")}
        >
          <Stethoscope className="size-4" />
          Tiếp nhận & bắt đầu khám
        </Button>
      )}
      {(canComplete || status === "COMPLETED") && (
        <DoctorMedicalRecordDialog
          appointmentId={appointmentId}
          patientName={patientName}
          completed={status === "COMPLETED"}
        />
      )}
      {canMarkNoShow && (
        <Button
          size="sm"
          variant="outline"
          className="rounded-lg border-rose-200 bg-white text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          disabled={pending}
          onClick={() => setAction("noShow")}
        >
          <UserRoundX className="size-4" />
          Không đến
        </Button>
      )}
      <AlertDialog
        open={!!action && allowed}
        onOpenChange={(open) => {
          if (!open && !pending) setAction(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl border-slate-200 bg-white text-slate-900">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {action && actions[action].title}
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-6 text-slate-600">
              {action && actions[action].description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-semibold">{patientName}</p>
            <p className="mt-1 text-sm text-slate-500">
              {new Date(startAt).toLocaleString("vi-VN", {
                timeZone: "Asia/Ho_Chi_Minh",
                dateStyle: "short",
                timeStyle: "short",
              })}
            </p>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={pending}
              className="border-slate-200 bg-white text-slate-700"
            >
              Quay lại
            </AlertDialogCancel>
            <Button
              className={
                action === "noShow"
                  ? "bg-rose-700 text-white hover:bg-rose-800"
                  : "bg-blue-700 text-white hover:bg-blue-800"
              }
              disabled={pending}
              onClick={() => void confirm()}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              {pending ? "Đang cập nhật…" : action && actions[action].button}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
