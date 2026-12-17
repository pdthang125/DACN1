"use client";

import { Bell, CalendarOff } from "lucide-react";
import type { loadDoctorSchedule } from "@/lib/actions/doctor-schedule";
import styles from "./DoctorSchedule.module.css";

type Schedule = Awaited<ReturnType<typeof loadDoctorSchedule>>;

interface Props {
  days: Date[];
  appointments: Schedule["appointments"];
  timeOffs: Schedule["timeOffs"];
  selected: string;
  now: number;
  onSelectDay: (date: string) => void;
}

const dayKey = (date: Date) =>
  date.toLocaleDateString("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
const time = (date: Date | string | number) =>
  new Date(date).toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
  });
const minuteOfDay = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return (
    Number(parts.find((part) => part.type === "hour")?.value) * 60 +
    Number(parts.find((part) => part.type === "minute")?.value)
  );
};

export default function DoctorWeekCalendar({
  days,
  appointments,
  timeOffs,
  selected,
  now,
  onSelectDay,
}: Props) {
  const visible = appointments.filter(
    (item) => !["CANCELLED", "EXPIRED"].includes(item.status),
  );
  const bounds = [
    ...visible,
    ...timeOffs.filter((item) => item.isApproved),
  ].flatMap((item) => {
    const start = new Date(item.startAt);
    const end = new Date(item.endAt);
    if (dayKey(start) !== dayKey(end)) return [0, 1440];
    return [minuteOfDay(start), minuteOfDay(end)];
  });
  const startHour = Math.min(7, Math.floor(Math.min(...bounds, 420) / 60));
  const endHour = Math.max(19, Math.ceil(Math.max(...bounds, 1140) / 60));
  const height = (endHour - startHour) * 96;
  const today = dayKey(new Date(now));
  const tomorrow = dayKey(
    new Date(new Date(today + "T00:00:00+07:00").getTime() + 86400000),
  );

  return (
    <section
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      aria-label="Lịch biểu tuần của bác sĩ"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <h2 className="font-bold text-slate-900">Lịch khám trong tuần</h2>
        <div className="flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded bg-blue-600" />
            Đã xác nhận
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded bg-red-600" />
            Trong 60 phút / đến giờ
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded bg-orange-500" />
            Trong 24 giờ
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded bg-amber-300" />
            Chờ cọc / đổi lịch
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded bg-slate-300" />
            Lịch nghỉ
          </span>
        </div>
      </div>
      <div className="max-h-[760px] overflow-auto">
        <div className="min-w-[1120px]">
          <div className="sticky top-0 z-30 grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b bg-white">
            <div className="flex items-center justify-center text-xs font-medium text-slate-500">
              GMT+7
            </div>
            {days.map((day) => {
              const key = dayKey(day);
              const count = visible.filter(
                (item) => dayKey(new Date(item.startAt)) === key,
              ).length;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected === key}
                  onClick={() => onSelectDay(key)}
                  className={`border-l px-2 py-4 text-center transition-colors hover:bg-blue-50 ${selected === key ? "bg-blue-50 ring-2 ring-inset ring-blue-500" : ""}`}
                >
                  <p className="text-xs font-bold uppercase text-slate-500">
                    {day.toLocaleDateString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                      weekday: "long",
                    })}
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold ${key === today ? "text-blue-700" : "text-slate-900"}`}
                  >
                    {day.toLocaleDateString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                      day: "2-digit",
                      month: "2-digit",
                    })}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {key === today
                      ? "Hôm nay · "
                      : key === tomorrow
                        ? "Ngày mai · "
                        : ""}
                    {count} lịch
                  </p>
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))]">
            <div className="relative bg-slate-50" style={{ height }}>
              {Array.from({ length: endHour - startHour }, (_, index) => (
                <div
                  key={index}
                  className="absolute right-3 text-xs font-medium tabular-nums text-slate-500"
                  style={{ top: index * 96 + 6 }}
                >
                  {String(startHour + index).padStart(2, "0")}:00
                  {(startHour + index === 7 ||
                    startHour + index === 12 ||
                    startHour + index === 18) && (
                    <p className="mt-1 text-[10px]">
                      {startHour + index < 12
                        ? "Sáng"
                        : startHour + index < 18
                          ? "Chiều"
                          : "Tối"}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {days.map((day) => {
              const key = dayKey(day);
              const dayStart = day.getTime();
              const rangeStart = dayStart + startHour * 3600000;
              const rangeEnd = dayStart + endHour * 3600000;
              const events = [
                ...visible.map((item) => ({
                  id: item.id,
                  start: new Date(item.startAt).getTime(),
                  end: new Date(item.endAt).getTime(),
                  title: item.patient.fullName,
                  room: item.room?.name,
                  status: item.status as string,
                  off: false,
                  detail: item.symptom,
                })),
                ...timeOffs
                  .filter((item) => item.isApproved)
                  .map((item) => ({
                    id: item.id,
                    start: new Date(item.startAt).getTime(),
                    end: new Date(item.endAt).getTime(),
                    title: "Lịch nghỉ",
                    room: undefined,
                    status: "TIME_OFF",
                    off: true,
                    detail: item.reason,
                  })),
              ]
                .filter(
                  (item) => item.start < rangeEnd && item.end > rangeStart,
                )
                .sort((a, b) => a.start - b.start || b.end - a.end);
              // Các sự kiện giao nhau dùng cột riêng để không che khuất nhau.
              const laidOut: Array<
                (typeof events)[number] & { lane: number; columns: number }
              > = [];
              let group: typeof laidOut = [];
              let laneEnds: number[] = [];
              let groupEnd = -Infinity;
              function finishGroup() {
                for (const item of group) item.columns = laneEnds.length;
                group = [];
                laneEnds = [];
              }
              for (const event of events) {
                if (event.start >= groupEnd) finishGroup();
                let lane = laneEnds.findIndex((end) => end <= event.start);
                if (lane < 0) lane = laneEnds.length;
                laneEnds[lane] = event.end;
                const item = { ...event, lane, columns: 1 };
                group.push(item);
                laidOut.push(item);
                groupEnd = Math.max(groupEnd, event.end);
              }
              finishGroup();
              const currentMinute = (now - rangeStart) / 60000;
              return (
                <div
                  key={key}
                  className={`relative border-l ${key === today ? "bg-blue-50/40" : selected === key ? "bg-slate-50/70" : "bg-white"}`}
                  style={{
                    height,
                    backgroundImage:
                      "repeating-linear-gradient(to bottom, transparent 0px, transparent 47px, #f1f5f9 47px, #f1f5f9 48px, transparent 48px, transparent 95px, #e2e8f0 95px, #e2e8f0 96px)",
                  }}
                >
                  {laidOut.map((event) => {
                    const remaining = event.start - now;
                    const active =
                      event.status === "CONFIRMED" && event.end > now;
                    const urgent = active && remaining <= 3600000;
                    const soon = active && remaining <= 86400000;
                    const color = event.off
                      ? "border-slate-300 bg-slate-100 text-slate-700"
                      : urgent
                        ? "border-red-700 bg-red-600 text-white"
                        : soon
                          ? "border-orange-500 bg-orange-100 text-orange-950"
                          : event.status === "IN_PROGRESS"
                            ? "border-emerald-600 bg-emerald-100 text-emerald-950"
                            : [
                                  "PENDING_PAYMENT",
                                  "RESCHEDULE_PENDING",
                                ].includes(event.status)
                              ? "border-amber-400 bg-amber-50 text-amber-950"
                              : ["COMPLETED", "NO_SHOW"].includes(event.status)
                                ? "border-slate-300 bg-slate-100 text-slate-600"
                                : "border-blue-600 bg-blue-600 text-white";
                    const top =
                      ((Math.max(event.start, rangeStart) - rangeStart) /
                        60000) *
                      1.6;
                    const eventHeight =
                      ((Math.min(event.end, rangeEnd) -
                        Math.max(event.start, rangeStart)) /
                        60000) *
                      1.6;
                    return (
                      <button
                        key={event.id}
                        type="button"
                        title={`${event.title} · ${time(event.start)}–${time(event.end)} · ${event.detail || ""}`}
                        onClick={() => onSelectDay(key)}
                        className={`absolute z-10 overflow-hidden rounded-lg border-l-4 p-1.5 text-left shadow-sm transition-shadow hover:z-20 hover:ring-2 hover:ring-slate-900 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-slate-900 ${color}`}
                        style={{
                          top: top + 1,
                          height: Math.max(eventHeight - 2, 12),
                          left: `calc(${(event.lane / event.columns) * 100}% + 3px)`,
                          width: `calc(${100 / event.columns}% - 6px)`,
                        }}
                      >
                        <div className="flex items-center gap-1 text-[11px] font-bold tabular-nums">
                          {event.off ? (
                            <CalendarOff size={12} className="shrink-0" />
                          ) : soon ? (
                            <Bell
                              size={12}
                              className={`shrink-0 ${styles.bell}`}
                            />
                          ) : null}
                          <span className="truncate">
                            {time(event.start)}–{time(event.end)}
                          </span>
                        </div>
                        {eventHeight >= 40 && (
                          <p className="mt-1 truncate text-xs font-semibold">
                            {event.title}
                          </p>
                        )}
                        {eventHeight >= 75 && (
                          <p className="mt-1 line-clamp-2 text-[11px] opacity-90">
                            {event.room || event.detail}
                          </p>
                        )}
                      </button>
                    );
                  })}
                  {key === today &&
                    currentMinute >= 0 &&
                    currentMinute < (endHour - startHour) * 60 && (
                      <div
                        className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-red-500"
                        style={{ top: currentMinute * 1.6 }}
                      >
                        <span className="absolute -left-1 -top-1 size-2 rounded-full bg-red-500" />
                      </div>
                    )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
