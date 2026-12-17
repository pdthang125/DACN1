import { getUserAppointments } from "@/lib/actions/appointments";
import NoNextAppointments from "./NoNextAppointments";
import { CalendarDays, Clock3, ArrowRight, Check } from "lucide-react";
import Link from "next/link";

export default async function NextAppointment() {
  const appointments = await getUserAppointments();
  const now = new Date();
  const next = appointments
    .filter(
      (appointment) =>
        appointment.status === "CONFIRMED" &&
        new Date(appointment.startAt) > now,
    )
    .sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    )[0];
  if (!next) return <NoNextAppointments />;

  return (
    <article className="flex flex-col rounded-[28px] border border-blue-100 bg-white p-7 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-[#101b46]">Lịch hẹn sắp tới</h2>
        <CalendarDays className="size-5 text-blue-600" />
      </div>
      <div className="my-6 flex items-center gap-3">
        <img
          src={next.doctorImageUrl || "/doctor/doctor1.png"}
          alt=""
          className="size-12 rounded-full object-cover"
        />
        <div>
          <h3 className="font-semibold text-slate-900">{next.doctorName}</h3>
          <p className="mt-1 text-sm text-slate-500">
            {next.service?.name ?? "Khám nha khoa"}
          </p>
        </div>
      </div>
      <div className="space-y-4 border-y border-slate-100 py-5">
        <p className="flex items-center gap-3 text-sm text-slate-600">
          <CalendarDays className="size-4 text-blue-600" />
          {new Date(next.startAt).toLocaleDateString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
            weekday: "long",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          })}
        </p>
        <p className="flex items-center gap-3 text-sm font-bold text-[#101b46]">
          <Clock3 className="size-4 text-blue-600" />
          {next.time}
        </p>
        <p className="text-sm text-slate-500">
          {next.room?.name ?? "Nha khoa SmileCare"}
        </p>
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-6">
        <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
          <Check className="size-4" />
          Đã xác nhận
        </span>
        <Link
          href="/appointments"
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
        >
          Xem chi tiết
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </article>
  );
}
