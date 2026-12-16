"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Plus,
  X,
  Bell,
  ArrowRight,
} from "lucide-react";
import {
  loadDoctorSchedule,
  saveDoctorTimeOff,
} from "@/lib/actions/doctor-schedule";
import type { TimeOffType } from "@prisma/client";
import styles from "./DoctorSchedule.module.css";
import DoctorWeekCalendar from "./DoctorWeekCalendar";
import DoctorAppointmentActions from "./DoctorAppointmentActions";

const types: Record<TimeOffType, string> = {
  VACATION: "Nghỉ phép",
  SICK_LEAVE: "Nghỉ ốm",
  CONFERENCE: "Công tác / hội nghị",
  PERSONAL: "Việc cá nhân / đột xuất",
  HOLIDAY: "Nghỉ lễ",
};
const statuses: Record<string, string> = {
  PENDING_PAYMENT: "Chờ cọc",
  CONFIRMED: "Đã xác nhận",
  RESCHEDULE_PENDING: "Chờ đổi lịch",
  IN_PROGRESS: "Đang khám",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  NO_SHOW: "Không đến",
  EXPIRED: "Hết hạn đặt cọc",
};
const dateKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
const weekStart = (date: Date) => {
  const local = new Date(`${dateKey(date)}T00:00:00+07:00`);
  const weekday = new Date(local.getTime() + 7 * 3600000).getUTCDay();
  return dateKey(new Date(local.getTime() - ((weekday + 6) % 7) * 86400000));
};
const clock = (date: Date | string) =>
  new Date(date).toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
  });
const errors: Record<string, string> = {
  TIME_OFF_OVERLAP: "Thời gian này đã có lịch nghỉ.",
  INVALID_TIME_RANGE: "Giờ kết thúc phải sau giờ bắt đầu.",
  TIME_OFF_IN_PAST: "Vui lòng chọn khoảng nghỉ chưa kết thúc.",
  REASON_REQUIRED: "Nhập lý do từ 1 đến 1.000 ký tự.",
  APPOINTMENT_IN_PROGRESS: "Đang có ca khám diễn ra trong khoảng này. Hãy hoàn thành ca khám trước.",
  INVALID_SUBSTITUTE: "Bác sĩ nhận ca không hợp lệ.",
  SUBSTITUTE_NOT_AVAILABLE: "Bác sĩ nhận ca vừa có lịch trùng. Danh sách đã được cập nhật, vui lòng chọn lại.",
  TIME_OFF_CONFLICTS_CHANGED: "Lịch hẹn vừa thay đổi. Danh sách đã được cập nhật, vui lòng kiểm tra lại.",
};

type TimeOffResult = Extract<
  Awaited<ReturnType<typeof saveDoctorTimeOff>>,
  { ok: true }
>["result"];
type TimeOffConflict = Extract<TimeOffResult, { saved: false }>["conflicts"][number];
const CANCEL = "CANCEL";

export default function DoctorSchedule() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const [date, setDate] = useState(() => weekStart(new Date()));
  const [selected, setSelected] = useState(() => dateKey(new Date()));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [conflicts, setConflicts] = useState<TimeOffConflict[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [acknowledged, setAcknowledged] = useState(false);
  const cancelCount = conflicts.filter((c) => assignments[c.id] === CANCEL).length;
  const [form, setForm] = useState({
    type: "SICK_LEAVE" as TimeOffType,
    start: "",
    end: "",
    reason: "",
  });
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["own-doctor-schedule", date],
    queryFn: () => loadDoctorSchedule(date),
    refetchInterval: 30000,
  });
  const days = Array.from(
    { length: 7 },
    (_, index) =>
      new Date(new Date(`${date}T00:00:00+07:00`).getTime() + index * 86400000),
  );
  const visits =
    query.data?.appointments.filter(
      (appointment) => dateKey(new Date(appointment.startAt)) === selected,
    ) ?? [];
  const nextVisit = query.data?.appointments
    .filter(
      (visit) =>
        visit.status === "CONFIRMED" &&
        new Date(visit.startAt).getTime() >= now,
    )
    .sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    )[0];

  function urgency(visit: {
    status: string;
    startAt: Date | string;
    endAt: Date | string;
  }) {
    const remaining = new Date(visit.startAt).getTime() - now;
    if (visit.status !== "CONFIRMED" || new Date(visit.endAt).getTime() <= now)
      return null;
    if (remaining <= 0) return { urgent: true };
    const minutes = Math.ceil(remaining / 60_000);
    if (minutes <= 60) return { urgent: true };
    if (minutes <= 1440)
      return {
        urgent: false,
      };
    return null;
  }

  function isTomorrow(startAt: Date | string) {
    const today = dateKey(new Date(now));
    const tomorrow = dateKey(
      new Date(new Date(`${today}T00:00:00+07:00`).getTime() + 86400000),
    );
    return dateKey(new Date(startAt)) === tomorrow;
  }
  function move(days: number) {
    const next = dateKey(
      new Date(new Date(`${date}T00:00:00+07:00`).getTime() + days * 86400000),
    );
    setDate(next);
    setSelected(next);
  }
  function edit(value: Partial<typeof form>) {
    setForm((current) => ({ ...current, ...value }));
    setConflicts([]);
    setAcknowledged(false);
    setMessage("");
  }
  function showConflicts(next: TimeOffConflict[]) {
    setConflicts(next);
    setAcknowledged(false);
    setAssignments(
      Object.fromEntries(next.map((c) => [c.id, c.suggestedDoctorId ?? CANCEL])),
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await saveDoctorTimeOff({
        ...form,
        ...(conflicts.length
          ? {
              assignments: Object.fromEntries(
                conflicts.map((c) => [
                  c.id,
                  assignments[c.id] === CANCEL ? null : assignments[c.id],
                ]),
              ),
            }
          : {}),
      });
      if (!response.ok) {
        setMessage(errors[response.error] ?? "Chưa lưu được lịch nghỉ. Vui lòng thử lại.");
        if (
          response.error === "SUBSTITUTE_NOT_AVAILABLE" ||
          response.error === "TIME_OFF_CONFLICTS_CHANGED"
        ) {
          const refreshed = await saveDoctorTimeOff({ ...form });
          if (refreshed.ok && !refreshed.result.saved) showConflicts(refreshed.result.conflicts);
          else setConflicts([]);
        }
        return;
      }
      const result = response.result;
      if (!result.saved) {
        showConflicts(result.conflicts);
        return;
      }
      setOpen(false);
      setConflicts([]);
      setMessage(
        [
          "Đã lưu lịch nghỉ.",
          result.reassigned ? `Đã chuyển ${result.reassigned} lịch hẹn cho bác sĩ khác.` : "",
          result.cancelled ? `Đã hủy ${result.cancelled} lịch hẹn không có người nhận.` : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
      await client.invalidateQueries({ queryKey: ["own-doctor-schedule"] });
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white px-5 py-5">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <CalendarDays className="text-blue-700" />
          <span className="font-bold">SmileCare</span>
          <span className="ml-auto text-sm text-slate-500">Cổng bác sĩ</span>
        </div>
      </header>
      <div className="mx-auto max-w-7xl space-y-7 px-5 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">{query.data?.doctorName}</p>
            <h1 className="mt-1 text-3xl font-bold">Lịch làm việc của tôi</h1>
          </div>
          <button
            onClick={() => {
              setOpen(true);
              setMessage("");
              setConflicts([]);
              setAcknowledged(false);
            }}
            className="flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white"
          >
            <Plus size={18} /> Đăng ký nghỉ
          </button>
        </div>
        {message && !open && (
          <p
            role="status"
            className="rounded-xl border border-blue-200 bg-blue-50 p-4"
          >
            {message}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button
            aria-label="Bảy ngày trước"
            onClick={() => move(-7)}
            className="rounded-lg border bg-white p-2"
          >
            <ChevronLeft />
          </button>
          <input
            aria-label="Ngày bắt đầu"
            type="date"
            value={date}
            onChange={(event) => {
              if (event.target.value) {
                setDate(
                  weekStart(new Date(`${event.target.value}T00:00:00+07:00`)),
                );
                setSelected(event.target.value);
              }
            }}
            className="rounded-lg border bg-white p-2"
          />
          <button
            aria-label="Bảy ngày sau"
            onClick={() => move(7)}
            className="rounded-lg border bg-white p-2"
          >
            <ChevronRight />
          </button>
          <button
            onClick={() => {
              const today = dateKey(new Date());
              setDate(weekStart(new Date()));
              setSelected(today);
            }}
            className="rounded-lg border bg-white px-4 py-2"
          >
            Hôm nay
          </button>
          <span className="ml-auto text-sm text-slate-500">
            Giờ Việt Nam · GMT+7
          </span>
        </div>
        {query.isPending && <p role="status">Đang tải lịch…</p>}
        {query.isError && (
          <div role="alert">
            Không tải được lịch.{" "}
            <button className="underline" onClick={() => void query.refetch()}>
              Thử lại
            </button>
          </div>
        )}
        {query.data && (
          <>
            {nextVisit && (
              <section
                className={`overflow-hidden rounded-2xl border p-5 sm:p-6 ${urgency(nextVisit)?.urgent ? "border-red-300 bg-red-50" : "border-orange-200 bg-orange-50"}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-5">
                  <div className="flex items-start gap-4">
                    <div
                      className={`rounded-xl p-3 ${urgency(nextVisit)?.urgent ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-800"}`}
                    >
                      <Bell
                        size={24}
                        className={styles.bell}
                        aria-hidden="true"
                      />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-600">
                        Lịch khám tiếp theo trong 7 ngày đang xem
                      </p>
                      <h2 className="mt-1 text-xl font-bold">
                        {nextVisit.patient.fullName}
                      </h2>
                      <p className="mt-1 text-sm text-slate-700">
                        {isTomorrow(nextVisit.startAt) && "Ngày mai · "}
                        {clock(nextVisit.startAt)} ·{" "}
                        {new Date(nextVisit.startAt).toLocaleDateString(
                          "vi-VN",
                          { timeZone: "Asia/Ho_Chi_Minh" },
                        )}
                        {nextVisit.room ? ` · ${nextVisit.room.name}` : ""}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelected(dateKey(new Date(nextVisit.startAt)));
                      document.getElementById("doctor-visits")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                    className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-700"
                  >
                    Xem lịch khám <ArrowRight size={16} />
                  </button>
                </div>
              </section>
            )}
            <DoctorWeekCalendar
              days={days}
              appointments={query.data.appointments}
              timeOffs={query.data.timeOffs}
              selected={selected}
              now={now}
              onSelectDay={(day) => {
                setSelected(day);
                document.getElementById("doctor-visits")?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              }}
            />
            <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
              <section
                id="doctor-visits"
                className="scroll-mt-6 rounded-2xl border bg-white p-5"
              >
                <h2 className="mb-5 text-lg font-bold">
                  Lịch hẹn ngày {selected.split("-").reverse().join("/")}
                  {isTomorrow(`${selected}T00:00:00+07:00`) && (
                    <span className="ml-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                      Ngày mai
                    </span>
                  )}
                </h2>
                {!visits.length && (
                  <p className="py-10 text-center text-slate-500">
                    Chưa có lịch hẹn trong ngày.
                  </p>
                )}
                <div className="space-y-3">
                  {visits.map((appointment) => {
                    const warning = urgency(appointment);
                    return (
                      <article
                        key={appointment.id}
                        className={`flex flex-wrap gap-4 rounded-xl border border-l-4 p-4 transition-colors ${
                          warning
                            ? warning.urgent
                              ? "border-red-200 border-l-red-600 bg-red-50"
                              : "border-orange-200 border-l-orange-500 bg-orange-50"
                            : "border-slate-200 border-l-slate-200 bg-white"
                        }`}
                      >
                        <div
                          className={`w-28 text-xl font-bold tabular-nums ${warning?.urgent ? "text-red-800" : warning ? "text-orange-900" : "text-blue-700"}`}
                        >
                          {isTomorrow(appointment.startAt) && (
                            <p className="mb-1 text-xs font-semibold">
                              Ngày mai
                            </p>
                          )}
                          {clock(appointment.startAt)}
                          <p className="mt-1 text-xs font-normal text-slate-500">
                            đến {clock(appointment.endAt)}
                          </p>
                        </div>
                        <div className="min-w-40 flex-1">
                          <h3 className="font-semibold">
                            {appointment.patient.fullName}
                          </h3>
                          <p className="mt-1 text-sm text-slate-500">
                            {appointment.symptom}
                          </p>
                          {appointment.room && (
                            <p className="mt-2 text-sm">
                              {appointment.room.name}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-start gap-2 sm:items-end">
                          {warning && (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${warning.urgent ? "bg-red-700 text-white" : "bg-orange-100 text-orange-900"}`}
                            >
                              <Bell
                                size={14}
                                className={styles.bell}
                                aria-hidden="true"
                              />
                              {clock(appointment.startAt)}
                            </span>
                          )}
                          <span
                            className={`h-fit rounded-full px-3 py-1 text-xs font-semibold ${
                              appointment.status === "IN_PROGRESS"
                                ? "bg-violet-100 text-violet-800"
                                : appointment.status === "COMPLETED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : appointment.status === "NO_SHOW"
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {statuses[appointment.status] ?? appointment.status}
                          </span>
                        </div>
                        <DoctorAppointmentActions
                          appointmentId={appointment.id}
                          patientName={appointment.patient.fullName}
                          startAt={appointment.startAt}
                          status={appointment.status}
                          now={now}
                        />
                      </article>
                    );
                  })}
                </div>
              </section>
              <aside className="space-y-5">
                <section className="rounded-2xl border bg-white p-5">
                  <h2 className="mb-4 flex items-center gap-2 font-bold">
                    <Clock3 size={18} />
                    Ca làm việc hiện hành
                  </h2>
                  {!query.data.schedules.length && (
                    <p className="text-sm text-slate-500">
                      Chưa có ca làm việc.
                    </p>
                  )}
                  {query.data.schedules.map((schedule) => (
                    <p
                      key={schedule.id}
                      className="flex justify-between py-2 text-sm"
                    >
                      <span>
                        {
                          [
                            "CN",
                            "Thứ 2",
                            "Thứ 3",
                            "Thứ 4",
                            "Thứ 5",
                            "Thứ 6",
                            "Thứ 7",
                          ][schedule.dayOfWeek]
                        }
                      </span>
                      <span>
                        {schedule.startTime}–{schedule.endTime}
                      </span>
                    </p>
                  ))}
                </section>
                <section className="rounded-2xl border bg-white p-5">
                  <h2 className="mb-4 font-bold">Lịch nghỉ trong 7 ngày</h2>
                  {!query.data.timeOffs.length && (
                    <p className="text-sm text-slate-500">
                      Chưa đăng ký lịch nghỉ.
                    </p>
                  )}
                  {query.data.timeOffs.map((off) => (
                    <article
                      key={off.id}
                      className="mb-3 rounded-xl bg-amber-50 p-3"
                    >
                      <p className="text-sm font-semibold">
                        {types[off.type]} ·{" "}
                        {off.isApproved ? "Có hiệu lực" : "Chờ duyệt"}
                      </p>
                      <p className="mt-1 text-xs">
                        {new Date(off.startAt).toLocaleString("vi-VN", {
                          timeZone: "Asia/Ho_Chi_Minh",
                        })}{" "}
                        –{" "}
                        {new Date(off.endAt).toLocaleString("vi-VN", {
                          timeZone: "Asia/Ho_Chi_Minh",
                        })}
                      </p>
                      <p className="mt-2 break-words text-sm text-slate-600">
                        {off.reason}
                      </p>
                    </article>
                  ))}
                </section>
              </aside>
            </div>
          </>
        )}
      </div>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="time-off-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6"
          >
            <div className="mb-5 flex justify-between">
              <h2 id="time-off-title" className="text-xl font-bold">
                Đăng ký lịch nghỉ
              </h2>
              <button
                disabled={busy}
                aria-label="Đóng"
                onClick={() => setOpen(false)}
              >
                <X />
              </button>
            </div>
            <form onSubmit={submit} className="space-y-4">
              <label className="block text-sm font-medium">
                Loại nghỉ
                <select
                  value={form.type}
                  onChange={(event) =>
                    edit({ type: event.target.value as TimeOffType })
                  }
                  className="mt-2 w-full rounded-lg border p-3"
                >
                  {Object.entries(types).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                Bắt đầu
                <input
                  required
                  type="datetime-local"
                  value={form.start}
                  onChange={(event) => edit({ start: event.target.value })}
                  className="mt-2 w-full rounded-lg border p-3"
                />
              </label>
              <label className="block text-sm font-medium">
                Kết thúc
                <input
                  required
                  type="datetime-local"
                  value={form.end}
                  onChange={(event) => edit({ end: event.target.value })}
                  className="mt-2 w-full rounded-lg border p-3"
                />
              </label>
              <label className="block text-sm font-medium">
                Lý do
                <textarea
                  required
                  maxLength={1000}
                  value={form.reason}
                  onChange={(event) => edit({ reason: event.target.value })}
                  className="mt-2 min-h-24 w-full rounded-lg border p-3"
                />
              </label>
              <p className="text-sm text-slate-500">
                Lịch nghỉ có hiệu lực ngay khi lưu và chặn đặt lịch mới trong
                khoảng này.
              </p>
              {!!conflicts.length && (
                <div className="rounded-xl bg-amber-50 p-4 text-sm">
                  <p className="font-bold">
                    Có {conflicts.length} lịch hẹn bị ảnh hưởng
                  </p>
                  <p className="mt-1 text-slate-600">
                    Chọn bác sĩ nhận ca cho từng lịch. Lịch không có người nhận sẽ bị hủy và tiền cọc được hoàn.
                  </p>
                  <ul className="my-3 space-y-3">
                    {conflicts.map((item) => (
                      <li key={item.id} className="rounded-lg bg-white p-3">
                        <p className="font-semibold">
                          {item.patient.fullName}
                          {item.service && (
                            <span className="font-normal text-slate-500"> · {item.service.name}</span>
                          )}
                        </p>
                        <p className="text-slate-600">
                          {clock(item.startAt)} – {clock(item.endAt)},{" "}
                          {new Date(item.startAt).toLocaleDateString("vi-VN", {
                            timeZone: "Asia/Ho_Chi_Minh",
                          })}{" "}
                          · {statuses[item.status] ?? item.status}
                        </p>
                        <label className="mt-2 block">
                          <span className="sr-only">Bác sĩ nhận ca</span>
                          <select
                            value={assignments[item.id] ?? CANCEL}
                            onChange={(event) => {
                              setAssignments((current) => ({
                                ...current,
                                [item.id]: event.target.value,
                              }));
                              setAcknowledged(false);
                            }}
                            className="w-full rounded-lg border p-2"
                          >
                            {item.candidates.map((candidate) => (
                              <option key={candidate.id} value={candidate.id}>
                                BS. {candidate.name} · {candidate.speciality}
                                {candidate.sameSpeciality ? " (cùng chuyên khoa)" : ""}
                              </option>
                            ))}
                            <option value={CANCEL}>
                              {item.candidates.length
                                ? "Không chuyển – hủy lịch và hoàn cọc"
                                : "Không có bác sĩ trống ca – hủy lịch và hoàn cọc"}
                            </option>
                          </select>
                        </label>
                      </li>
                    ))}
                  </ul>
                  {cancelCount > 0 && (
                    <label className="flex gap-2">
                      <input
                        required
                        type="checkbox"
                        checked={acknowledged}
                        onChange={(event) =>
                          setAcknowledged(event.target.checked)
                        }
                      />
                      Tôi xác nhận hủy {cancelCount} lịch hẹn; bệnh nhân sẽ được thông báo và hoàn cọc.
                    </label>
                  )}
                </div>
              )}
              {message && (
                <p role="alert" className="text-sm text-red-700">
                  {message}
                </p>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setOpen(false)}
                  className="rounded-lg border px-4 py-3"
                >
                  Hủy
                </button>
                <button
                  disabled={busy || (cancelCount > 0 && !acknowledged)}
                  className="rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {busy
                    ? "Đang lưu…"
                    : conflicts.length
                      ? "Lưu lịch nghỉ và chuyển ca"
                      : "Lưu lịch nghỉ"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
