import { currentUser } from "@clerk/nextjs/server";
import { ArrowRight, CalendarDays, Mic, HeartPulse } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default async function WelcomeSection() {
  const user = await currentUser();
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()),
  );
  const greeting =
    hour < 12 ? "buổi sáng" : hour < 18 ? "buổi chiều" : "buổi tối";

  return (
    <section className="relative isolate overflow-hidden bg-[#eef2ff]">
      <div className="absolute inset-y-0 right-0 hidden w-[58%] lg:block">
        <Image
          src="/modern_dental_hero_1778662471313.png"
          alt="Bác sĩ chăm sóc răng miệng cho bệnh nhân tại phòng khám"
          fill
          priority
          sizes="58vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#eef2ff] via-[#eef2ff]/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#eef2ff] to-transparent" />
      </div>
      <div className="relative mx-auto grid max-w-7xl gap-8 px-6 pb-24 pt-14 lg:min-h-[620px] lg:grid-cols-[1.05fr_1fr] lg:items-center lg:px-8 lg:pb-28 lg:pt-16">
        <div className="max-w-xl">
          <p className="mb-6 text-sm font-semibold text-blue-800">
            Chào {greeting}, {user?.firstName || "bạn"}.
          </p>
          <h1 className="text-4xl font-bold leading-[1.15] tracking-[-0.045em] text-[#101b46] sm:text-5xl lg:text-[58px]">
            Nụ cười khỏe mạnh.
            <br />
            <span className="text-[#2547e8]">An tâm</span> mỗi ngày.
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-slate-600">
            Chăm sóc răng miệng theo cách của bạn. Đặt lịch với bác sĩ, theo dõi
            buổi khám và tìm sự hỗ trợ khi cần.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/appointments"
              className="inline-flex min-h-12 items-center gap-3 rounded-xl bg-[#2547e8] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-800"
            >
              <CalendarDays className="size-4" />
              Đặt lịch khám
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/voice"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-blue-300 bg-white/70 px-6 py-3 text-sm font-semibold text-blue-800 transition hover:bg-white"
            >
              <Mic className="size-4" />
              Trò chuyện với AI
            </Link>
          </div>
          <div className="mt-9 flex items-center gap-3 text-sm text-slate-600">
            <HeartPulse className="size-5 text-blue-600" />
            Lịch hẹn và hồ sơ sức khỏe trong cùng một nơi.
          </div>
        </div>
        <div className="relative h-64 overflow-hidden rounded-[28px] sm:h-80 lg:hidden">
          <Image
            src="/modern_dental_hero_1778662471313.png"
            alt="Không gian chăm sóc nha khoa"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 0vw"
            className="object-cover object-[center_60%]"
          />
        </div>
      </div>
    </section>
  );
}
