"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardPlus, Loader2, Save, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import {
  getDoctorMedicalRecord,
  saveMedicalRecord,
} from "@/lib/actions/medical-records";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  appointmentId: string;
  patientName: string;
  completed: boolean;
}

const emptyForm = {
  diagnosis: "",
  treatment: "",
  prescription: "",
  doctorNotes: "",
  followUpDate: "",
};

export default function DoctorMedicalRecordDialog({
  appointmentId,
  patientName,
  completed,
}: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["doctor-medical-record", appointmentId],
    queryFn: () => getDoctorMedicalRecord(appointmentId),
    enabled: open,
    refetchOnWindowFocus: false,
  });
  const mutation = useMutation({ mutationFn: saveMedicalRecord });
  useEffect(() => {
    if (open && query.data) {
      const record = query.data.record;
      setForm(
        record
          ? {
              diagnosis: record.diagnosis,
              treatment: record.treatment,
              prescription: record.prescription,
              doctorNotes: record.doctorNotes,
              followUpDate: record.followUpDate,
            }
          : emptyForm,
      );
    }
  }, [open, query.data]);

  async function save(complete: boolean) {
    if (!query.data || mutation.isPending) return;
    if (!form.diagnosis.trim() || !form.treatment.trim()) {
      toast.error("Vui lòng nhập chẩn đoán và nội dung điều trị.");
      return;
    }
    try {
      await mutation.mutateAsync({
        appointmentId,
        ...form,
        complete,
        expectedUpdatedAt: query.data.record?.updatedAt ?? null,
      });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["own-doctor-schedule"] }),
        client.invalidateQueries({
          queryKey: ["doctor-medical-record", appointmentId],
        }),
        client.invalidateQueries({ queryKey: ["patient-medical-history"] }),
        client.invalidateQueries({ queryKey: ["getUserAppointments"] }),
        client.invalidateQueries({ queryKey: ["getAppointments"] }),
      ]);
      toast.success(
        complete
          ? "Đã lưu bệnh án và hoàn thành buổi khám."
          : "Đã lưu bệnh án.",
      );
      setOpen(false);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      toast.error(
        code === "MEDICAL_RECORD_CHANGED"
          ? "Bệnh án đã thay đổi ở phiên khác. Tải lại dữ liệu trước khi lưu."
          : code === "INVALID_FOLLOW_UP_DATE"
            ? "Ngày tái khám không hợp lệ."
            : code === "APPOINTMENT_NOT_READY_FOR_RECORD"
              ? "Trạng thái lịch hẹn đã thay đổi. Vui lòng tải lại."
              : "Không thể lưu bệnh án. Vui lòng kiểm tra thông tin và thử lại.",
      );
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="rounded-lg border-blue-200 bg-white text-blue-700 hover:bg-blue-50"
        onClick={() => setOpen(true)}
      >
        <ClipboardPlus className="size-4" />
        {completed ? "Xem / cập nhật bệnh án" : "Kết quả khám & đơn thuốc"}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!mutation.isPending) setOpen(value);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-slate-200 bg-white text-slate-900 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Bệnh án · {patientName}</DialogTitle>
            <DialogDescription>
              {completed
                ? "Kết quả đã được công bố cho patient. Các chỉnh sửa được lưu vào nhật ký."
                : "Lưu bản nháp trong lúc khám. Patient xem được kết quả sau khi hoàn thành buổi khám."}
            </DialogDescription>
          </DialogHeader>
          {query.isPending || query.isFetching ? (
            <p role="status" className="py-8 text-center text-slate-500">
              Đang tải bệnh án…
            </p>
          ) : query.isError ? (
            <p role="alert">
              Không tải được bệnh án.{" "}
              <button
                className="text-blue-700 underline"
                onClick={() => void query.refetch()}
              >
                Thử lại
              </button>
            </p>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save(false);
              }}
              className="space-y-4"
            >
              <fieldset disabled={mutation.isPending} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor={appointmentId + "-diagnosis"}>
                    Chẩn đoán / kết quả khám *
                  </Label>
                  <Textarea
                    id={appointmentId + "-diagnosis"}
                    value={form.diagnosis}
                    maxLength={10000}
                    required
                    rows={3}
                    onChange={(event) =>
                      setForm({ ...form, diagnosis: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={appointmentId + "-treatment"}>
                    Điều trị / hướng dẫn chăm sóc *
                  </Label>
                  <Textarea
                    id={appointmentId + "-treatment"}
                    value={form.treatment}
                    maxLength={10000}
                    required
                    rows={3}
                    onChange={(event) =>
                      setForm({ ...form, treatment: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={appointmentId + "-prescription"}>
                    Đơn thuốc (nếu có)
                  </Label>
                  <Textarea
                    id={appointmentId + "-prescription"}
                    value={form.prescription}
                    maxLength={10000}
                    rows={4}
                    placeholder="Tên thuốc, hàm lượng, liều dùng, đường dùng, số lần/ngày và số ngày sử dụng…"
                    onChange={(event) =>
                      setForm({ ...form, prescription: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={appointmentId + "-followup"}>
                    Ngày tái khám (nếu cần)
                  </Label>
                  <Input
                    id={appointmentId + "-followup"}
                    type="date"
                    value={form.followUpDate}
                    onChange={(event) =>
                      setForm({ ...form, followUpDate: event.target.value })
                    }
                  />
                </div>
                <div className="space-y-2 rounded-xl bg-slate-50 p-4">
                  <Label htmlFor={appointmentId + "-notes"}>
                    Ghi chú nội bộ bác sĩ
                  </Label>
                  <Textarea
                    id={appointmentId + "-notes"}
                    value={form.doctorNotes}
                    maxLength={10000}
                    rows={2}
                    onChange={(event) =>
                      setForm({ ...form, doctorNotes: event.target.value })
                    }
                  />
                  <p className="text-xs text-slate-500">
                    Chỉ bác sĩ phụ trách truy cập phần ghi chú này.
                  </p>
                </div>
              </fieldset>
              {mutation.isError && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={mutation.isPending}
                  onClick={() => void query.refetch()}
                >
                  Tải lại dữ liệu
                </Button>
              )}
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() => setOpen(false)}
                >
                  Đóng
                </Button>
                <Button
                  type="submit"
                  variant="outline"
                  disabled={mutation.isPending}
                >
                  {mutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Save className="size-4" />
                  )}
                  {completed ? "Lưu cập nhật" : "Lưu bản nháp"}
                </Button>
                {!completed && query.data?.status === "IN_PROGRESS" && (
                  <Button
                    type="button"
                    className="bg-emerald-700 text-white hover:bg-emerald-800"
                    disabled={mutation.isPending}
                    onClick={() => void save(true)}
                  >
                    <CheckCheck className="size-4" />
                    Lưu & hoàn thành khám
                  </Button>
                )}
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
