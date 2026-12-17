"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { getNextPatientAppointment } from "@/lib/actions/appointment-reminders";

export default function AppointmentCountdown() {
  const { isSignedIn, user } = useUser();
  const [now, setNow] = useState(() => Date.now());
  const { data: appointment } = useQuery({
    queryKey: ["getUserAppointments", "next-confirmed", user?.id],
    queryFn: getNextPatientAppointment,
    enabled: !!isSignedIn,
    refetchInterval: 15_000,
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  if (!isSignedIn || !appointment || appointment.status !== "CONFIRMED") return null;
  const seconds = Math.max(0, Math.ceil((new Date(appointment.startAt).getTime() - now) / 1_000));
  if (seconds === 0) return null;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return (
    <Link
      href="/appointments#user-appointments"
      className="fixed bottom-6 left-4 z-50 w-72 max-w-[calc(100vw-6rem)] rounded-2xl border border-blue-200 bg-white p-4 text-slate-900 shadow-xl sm:left-6"
      aria-label="Xem lịch hẹn sắp tới"
    >
      <div className="flex items-center gap-2 font-semibold text-blue-700">
        <CalendarClock className="size-5" />
        Lịch khám sắp tới
      </div>
      <p className="mt-2 text-sm">Bác sĩ {appointment.doctor.name}</p>
      <p className="text-sm text-slate-600">
        {new Date(appointment.startAt).toLocaleString("vi-VN", {
          timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short",
        })}
      </p>
      <p className="mt-2 font-semibold tabular-nums">
        Còn {days > 0 ? `${days} ngày ` : ""}{hours} giờ {minutes} phút {remainingSeconds} giây
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Đã xác nhận
      </p>
    </Link>
  );
}
