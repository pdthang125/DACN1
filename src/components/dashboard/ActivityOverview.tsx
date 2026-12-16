import NextAppointment from "./NextAppointment";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";

export default function ActivityOverview() {
  return (
    <section className="grid items-stretch gap-6 pb-16 lg:grid-cols-[1.4fr_1fr]">
      <article className="overflow-hidden rounded-[28px] bg-[#eef2ff] md:grid md:grid-cols-[0.9fr_1.1fr]">
        <div className="relative min-h-56">
          <Image
            src="/doctor/doctor1.png"
            alt="Bác sĩ nha khoa tại SmileCare"
            fill
            sizes="(max-width:768px) 100vw, 30vw"
            className="object-cover object-top"
          />
        </div>
        <div className="flex flex-col justify-center p-7 sm:p-9">
          <MessageCircle className="mb-5 size-7 text-[#2547e8]" />
          <h2 className="text-2xl font-bold leading-tight tracking-tight text-[#101b46]">
            Bạn cần
            <br />
            trợ giúp ngay?
          </h2>
          <p className="mt-4 text-sm leading-7 text-slate-600">
            Trò chuyện với trợ lý AI để tìm hiểu triệu chứng và cách chăm sóc
            răng miệng, hoặc đặt lịch để được bác sĩ thăm khám.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/voice"
              className="inline-flex items-center gap-2 rounded-xl bg-[#2547e8] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Chat AI
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/appointments"
              className="rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-800 hover:bg-blue-50"
            >
              Đặt lịch
            </Link>
          </div>
        </div>
      </article>
      <NextAppointment />
    </section>
  );
}
