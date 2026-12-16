"use client";

import { useMemo, useState } from "react";
import type { RefundStatus } from "@prisma/client";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";

import { useRefunds, useUpdateRefundStatus } from "@/hooks/use-refunds";
import type { RefundListItem } from "@/lib/services/refunds.service";
import {
  REFUND_NOTE_MAX_LENGTH,
  REFUND_NOTE_REQUIRED,
  REFUND_TRANSITIONS,
} from "@/lib/constants/refunds";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

const STATUS_META: Record<RefundStatus, { label: string; className: string }> = {
  PENDING: { label: "Chờ hoàn", className: "bg-amber-100 text-amber-800" },
  PROCESSING: { label: "Đang xử lý", className: "bg-blue-100 text-blue-700" },
  SUCCEEDED: { label: "Đã hoàn", className: "bg-emerald-100 text-emerald-700" },
  FAILED: { label: "Thất bại", className: "bg-red-100 text-red-700" },
};

const ACTION_META: Record<
  RefundStatus,
  { label: string; title: string; description: string; noteLabel: string; placeholder: string }
> = {
  PENDING: { label: "", title: "", description: "", noteLabel: "", placeholder: "" },
  PROCESSING: {
    label: "Bắt đầu xử lý",
    title: "Chuyển sang đang xử lý",
    description: "Đánh dấu yêu cầu đang được kế toán xử lý để tránh hoàn trùng.",
    noteLabel: "Ghi chú (không bắt buộc)",
    placeholder: "Ví dụ: Đã liên hệ khách xin số tài khoản",
  },
  SUCCEEDED: {
    label: "Xác nhận đã hoàn",
    title: "Xác nhận đã hoàn tiền",
    description: "Chỉ xác nhận sau khi đã chuyển khoản thành công. Bệnh nhân sẽ nhận thông báo kèm mã giao dịch.",
    noteLabel: "Mã giao dịch hoàn tiền",
    placeholder: "Ví dụ: FT26350123456",
  },
  FAILED: {
    label: "Báo thất bại",
    title: "Đánh dấu hoàn tiền thất bại",
    description: "Bệnh nhân sẽ nhận thông báo kèm lý do. Bạn có thể xử lý lại sau.",
    noteLabel: "Lý do thất bại",
    placeholder: "Ví dụ: Sai số tài khoản người nhận",
  },
};

const ERROR_MESSAGES: Record<string, string> = {
  REFUND_NOTE_REQUIRED: "Vui lòng nhập mã giao dịch hoặc lý do.",
  REFUND_STATUS_CHANGED_CONCURRENTLY: "Yêu cầu vừa được người khác cập nhật, danh sách đã được tải lại.",
  INVALID_REFUND_STATUS_TRANSITION: "Không thể chuyển sang trạng thái này.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
};

const CANCELLED_BY_LABELS: Record<string, string> = {
  PATIENT: "Bệnh nhân",
  DOCTOR: "Bác sĩ",
  ADMIN: "Quản trị viên",
};

const FILTERS: { value: "OPEN" | "ALL" | RefundStatus; label: string }[] = [
  { value: "OPEN", label: "Cần xử lý" },
  { value: "PENDING", label: "Chờ hoàn" },
  { value: "PROCESSING", label: "Đang xử lý" },
  { value: "FAILED", label: "Thất bại" },
  { value: "SUCCEEDED", label: "Đã hoàn" },
  { value: "ALL", label: "Tất cả" },
];

const formatMoney = (value: number) => `${value.toLocaleString("vi-VN")} ₫`;
const formatDateTime = (value: Date | string | null) =>
  value ? format(new Date(value), "HH:mm dd/MM/yyyy") : "—";

export default function RefundsPage() {
  const { data: refunds = [], isLoading, isError } = useRefunds();
  const updateMutation = useUpdateRefundStatus();

  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("OPEN");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<{ refund: RefundListItem; next: RefundStatus } | null>(null);
  const [note, setNote] = useState("");

  const counts = useMemo(() => {
    const byStatus = { PENDING: 0, PROCESSING: 0, SUCCEEDED: 0, FAILED: 0 } as Record<RefundStatus, number>;
    let openAmount = 0;
    for (const r of refunds) {
      byStatus[r.refundStatus] += 1;
      if (r.refundStatus !== "SUCCEEDED") openAmount += r.amount;
    }
    return { byStatus, open: refunds.length - byStatus.SUCCEEDED, openAmount };
  }, [refunds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return refunds.filter((r) => {
      const matchesFilter =
        filter === "ALL" ||
        (filter === "OPEN" ? r.refundStatus !== "SUCCEEDED" : r.refundStatus === filter);
      const matchesSearch =
        !q ||
        r.patient.fullName.toLowerCase().includes(q) ||
        r.patient.email.toLowerCase().includes(q) ||
        (r.patient.phone ?? "").includes(q) ||
        r.paymentCode.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [refunds, filter, search]);

  const noteRequired = action ? REFUND_NOTE_REQUIRED.includes(action.next) : false;

  function openAction(refund: RefundListItem, next: RefundStatus) {
    setAction({ refund, next });
    setNote("");
  }

  function submitAction() {
    if (!action || updateMutation.isPending) return;
    if (noteRequired && !note.trim()) {
      toast.error(ERROR_MESSAGES.REFUND_NOTE_REQUIRED);
      return;
    }
    updateMutation.mutate(
      {
        paymentId: action.refund.id,
        expectedStatus: action.refund.refundStatus,
        nextStatus: action.next,
        note,
      },
      {
        onSuccess: () => {
          toast.success(`Đã cập nhật: ${STATUS_META[action.next].label}`);
          setAction(null);
        },
        onError: (error) => {
          toast.error(ERROR_MESSAGES[error.message] ?? "Không thể cập nhật yêu cầu hoàn cọc.");
          if (error.message === "REFUND_STATUS_CHANGED_CONCURRENTLY") setAction(null);
        },
      },
    );
  }

  return (
    <div className="space-y-8">
      {/* HERO */}
      <div className="rounded-[2.5rem] bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#7c3aed] p-10 text-white shadow-xl shadow-blue-200">
        <div className="flex items-center gap-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white/20 backdrop-blur">
            <Wallet className="size-8 text-white" />
          </div>
          <div>
            <h1 className="text-5xl font-black">Hoàn tiền cọc</h1>
            <p className="mt-3 text-lg text-blue-100">
              Xử lý hoàn cọc cho các lịch hẹn đã thanh toán nhưng bị hủy
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-4">
          <div className="rounded-3xl bg-white/10 p-5 backdrop-blur">
            <p className="text-sm font-semibold text-blue-100">Cần xử lý</p>
            <div className="mt-3 flex items-center justify-between">
              <h3 className="text-4xl font-black">{counts.open}</h3>
              <Clock3 className="size-8 text-white/80" />
            </div>
          </div>
          <div className="rounded-3xl bg-white/10 p-5 backdrop-blur">
            <p className="text-sm font-semibold text-blue-100">Tổng tiền cần hoàn</p>
            <div className="mt-3 flex items-center justify-between">
              <h3 className="text-2xl font-black">{formatMoney(counts.openAmount)}</h3>
              <Wallet className="size-8 text-white/80" />
            </div>
          </div>
          <div className="rounded-3xl bg-red-400/20 p-5 backdrop-blur">
            <p className="text-sm font-semibold text-red-100">Thất bại</p>
            <div className="mt-3 flex items-center justify-between">
              <h3 className="text-4xl font-black">{counts.byStatus.FAILED}</h3>
              <AlertTriangle className="size-8 text-red-100" />
            </div>
          </div>
          <div className="rounded-3xl bg-emerald-400/20 p-5 backdrop-blur">
            <p className="text-sm font-semibold text-emerald-100">Đã hoàn</p>
            <div className="mt-3 flex items-center justify-between">
              <h3 className="text-4xl font-black">{counts.byStatus.SUCCEEDED}</h3>
              <CheckCircle2 className="size-8 text-emerald-100" />
            </div>
          </div>
        </div>
      </div>

      {/* TABLE */}
      <Card className="overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 bg-white px-8 py-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle className="text-3xl font-black text-slate-900">Yêu cầu hoàn cọc</CardTitle>
              <p className="mt-2 text-sm font-medium text-slate-400">
                Chuyển khoản thủ công cho bệnh nhân rồi xác nhận kèm mã giao dịch
              </p>
            </div>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tên, email, SĐT, mã thanh toán..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm font-medium outline-none transition-all focus:border-blue-500 focus:bg-white lg:w-80"
              />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {FILTERS.map((f) => {
              const count =
                f.value === "ALL" ? refunds.length
                : f.value === "OPEN" ? counts.open
                : counts.byStatus[f.value];
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${filter === f.value
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                >
                  {f.label}
                  <span className={`rounded-full px-2 py-0.5 text-xs ${filter === f.value ? "bg-white/20" : "bg-white"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-slate-100 bg-slate-50/70 hover:bg-slate-50/70">
                  <TableHead className="px-8 text-xs font-black uppercase tracking-wider text-slate-500">Bệnh nhân</TableHead>
                  <TableHead className="text-xs font-black uppercase tracking-wider text-slate-500">Lịch hẹn đã hủy</TableHead>
                  <TableHead className="text-xs font-black uppercase tracking-wider text-slate-500">Tiền cọc</TableHead>
                  <TableHead className="text-xs font-black uppercase tracking-wider text-slate-500">Yêu cầu lúc</TableHead>
                  <TableHead className="text-xs font-black uppercase tracking-wider text-slate-500">Trạng thái</TableHead>
                  <TableHead className="pr-8 text-xs font-black uppercase tracking-wider text-slate-500">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center text-slate-400">
                      <Loader2 className="mx-auto size-6 animate-spin" />
                    </TableCell>
                  </TableRow>
                ) : isError ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center text-red-600">
                      Không tải được danh sách hoàn cọc.
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-40 text-center text-slate-400">
                      Không có yêu cầu hoàn cọc nào.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((r) => (
                    <TableRow key={r.id} className="align-top border-b border-slate-100">
                      <TableCell className="px-8 py-5">
                        <p className="font-bold text-slate-900">{r.patient.fullName}</p>
                        <p className="text-xs text-slate-500">{r.patient.email}</p>
                        {r.patient.phone && <p className="text-xs text-slate-500">{r.patient.phone}</p>}
                      </TableCell>
                      <TableCell className="py-5 text-sm">
                        <p className="font-semibold text-slate-800">
                          {r.appointment.time} · {format(new Date(r.appointment.date), "dd/MM/yyyy")}
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.appointment.doctorName}
                          {r.appointment.serviceName && ` · ${r.appointment.serviceName}`}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Hủy bởi {CANCELLED_BY_LABELS[r.appointment.cancelledByRole ?? ""] ?? "—"} lúc{" "}
                          {formatDateTime(r.appointment.cancelledAt)}
                        </p>
                        {r.appointment.cancellationReason && (
                          <p className="mt-1 max-w-xs whitespace-normal text-xs italic text-slate-500">
                            “{r.appointment.cancellationReason}”
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-5 text-sm">
                        <p className="font-black text-slate-900">{formatMoney(r.amount)}</p>
                        <p className="text-xs text-slate-500">Mã TT: {r.paymentCode}</p>
                        {r.originalTransaction?.referenceCode && (
                          <p className="text-xs text-slate-500">Ref gốc: {r.originalTransaction.referenceCode}</p>
                        )}
                        <p className="text-xs text-slate-500">Đã cọc: {formatDateTime(r.paidAt)}</p>
                      </TableCell>
                      <TableCell className="py-5 text-sm text-slate-600">
                        {formatDateTime(r.refundRequestedAt)}
                      </TableCell>
                      <TableCell className="py-5">
                        <Badge className={`rounded-full border-0 px-3 py-1 text-xs font-bold ${STATUS_META[r.refundStatus].className}`}>
                          {STATUS_META[r.refundStatus].label}
                        </Badge>
                        {r.refundNote && (
                          <p className="mt-2 max-w-[200px] whitespace-normal text-xs text-slate-500">{r.refundNote}</p>
                        )}
                        {r.refundedAt && (
                          <p className="mt-1 text-xs text-slate-400">{formatDateTime(r.refundedAt)}</p>
                        )}
                      </TableCell>
                      <TableCell className="py-5 pr-8">
                        <div className="flex flex-col gap-2">
                          {REFUND_TRANSITIONS[r.refundStatus].map((next) => (
                            <Button
                              key={next}
                              size="sm"
                              variant={next === "SUCCEEDED" ? "default" : "outline"}
                              className={`rounded-xl ${next === "FAILED" ? "border-red-200 text-red-700 hover:bg-red-50" : ""}`}
                              disabled={updateMutation.isPending}
                              onClick={() => openAction(r, next)}
                            >
                              {next === "PROCESSING" && r.refundStatus === "FAILED" && (
                                <RotateCcw className="mr-1 size-3.5" />
                              )}
                              {next === "PROCESSING" && r.refundStatus === "FAILED"
                                ? "Xử lý lại"
                                : ACTION_META[next].label}
                            </Button>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={!!action}
        onOpenChange={(open) => {
          if (!open && !updateMutation.isPending) setAction(null);
        }}
      >
        <DialogContent className="rounded-3xl sm:max-w-[480px]">
          {action && (
            <>
              <DialogHeader>
                <DialogTitle>{ACTION_META[action.next].title}</DialogTitle>
                <DialogDescription>{ACTION_META[action.next].description}</DialogDescription>
              </DialogHeader>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <p className="font-semibold text-slate-900">{action.refund.patient.fullName}</p>
                <p className="text-slate-500">
                  {action.refund.patient.phone ?? action.refund.patient.email}
                </p>
                <p className="mt-2 text-lg font-black text-slate-900">{formatMoney(action.refund.amount)}</p>
                <p className="text-xs text-slate-500">Mã thanh toán: {action.refund.paymentCode}</p>
              </div>
              <label htmlFor="refund-note" className="text-sm font-medium text-slate-700">
                {ACTION_META[action.next].noteLabel}
                {noteRequired && <span className="text-red-600"> *</span>}
              </label>
              <Textarea
                id="refund-note"
                value={note}
                maxLength={REFUND_NOTE_MAX_LENGTH}
                onChange={(e) => setNote(e.target.value)}
                placeholder={ACTION_META[action.next].placeholder}
                disabled={updateMutation.isPending}
                className="min-h-20 rounded-xl"
              />
              <DialogFooter>
                <Button
                  variant="outline"
                  className="rounded-xl"
                  disabled={updateMutation.isPending}
                  onClick={() => setAction(null)}
                >
                  Đóng
                </Button>
                <Button
                  className={`rounded-xl ${action.next === "FAILED" ? "bg-red-600 hover:bg-red-700" : ""}`}
                  disabled={updateMutation.isPending || (noteRequired && !note.trim())}
                  onClick={submitAction}
                >
                  {updateMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                  {ACTION_META[action.next].label}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
