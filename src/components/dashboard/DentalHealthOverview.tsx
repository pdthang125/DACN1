import { getUserAppointmentStats } from "@/lib/actions/appointments";
import { currentUser } from "@clerk/nextjs/server";
import {
  Activity,
  CalendarDays,
  CalendarCheck,
  HeartPulse,
} from "lucide-react";

export default async function DentalHealthOverview() {
  const [stats, user] = await Promise.all([
    getUserAppointmentStats(),
    currentUser(),
  ]);
  const values = [
    {
      label: "Buổi khám hoàn thành",
      value: stats.completedAppointments,
      icon: Activity,
    },
    {
      label: "Tổng lịch hẹn",
      value: stats.totalAppointments,
      icon: CalendarDays,
    },
    {
      label: "Thành viên từ",
      value: user
        ? new Date(user.createdAt).toLocaleDateString("vi-VN", {
            timeZone: "Asia/Ho_Chi_Minh",
            month: "2-digit",
            year: "numeric",
          })
        : "—",
      icon: CalendarCheck,
    },
  ];
  return (
    <section
      aria-label="Hồ sơ sức khỏe"
      className="relative z-10 mx-auto -mt-12 max-w-6xl rounded-2xl border border-white bg-white px-6 py-6 shadow-[0_16px_60px_-20px_rgba(37,71,232,0.25)] lg:px-8"
    >
      <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-[1.1fr_repeat(3,1fr)]">
        <div className="flex items-center gap-3 sm:col-span-3 lg:col-span-1">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-blue-700">
            <HeartPulse className="size-6" />
          </div>
          <h2 className="text-base font-bold leading-6 text-[#101b46]">
            Hồ sơ
            <br className="hidden lg:block" /> sức khỏe
          </h2>
        </div>
        {values.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="flex items-center gap-4 border-t border-slate-100 pt-5 sm:border-t-0 sm:pt-0 lg:border-l lg:pl-6"
          >
            <Icon className="size-6 shrink-0 text-[#2547e8]" />
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#101b46]">
                {value}
              </p>
              <p className="mt-1 text-xs text-slate-500">{label}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
