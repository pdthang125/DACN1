import { CalendarDays, ArrowRight } from "lucide-react";
import Link from "next/link";

export default function NoNextAppointments() {
  return (
    <article className="flex flex-col items-start justify-center rounded-[28px] border border-blue-100 bg-white p-7 sm:p-8">
      <div className="mb-6 flex size-14 items-center justify-center rounded-full bg-[#eef2ff] text-blue-700">
        <CalendarDays className="size-7" />
      </div>
      <h2 className="text-xl font-bold text-[#101b46]">Lịch hẹn sắp tới</h2>
      <p className="mt-4 text-sm leading-7 text-slate-500">
        Bạn chưa có lịch khám đã xác nhận sắp tới. Chọn thời gian phù hợp để
        chăm sóc nụ cười của mình.
      </p>
      <Link
        href="/appointments"
        className="mt-7 inline-flex items-center gap-3 rounded-xl border border-blue-200 px-5 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50"
      >
        Đặt lịch khám
        <ArrowRight className="size-4" />
      </Link>
    </article>
  );
}
