import { ArrowRight, CalendarDays, Mic, Check } from "lucide-react";
import Link from "next/link";

export default function MainActions() {
  const actions = [
    {
      title: "Trợ lý Trí tuệ Nhân tạo",
      description:
        "Trao đổi về sức khỏe răng miệng, tìm hiểu triệu chứng và nhận hỗ trợ qua giọng nói.",
      icon: Mic,
      href: "/voice",
      cta: "Bắt đầu trò chuyện",
      benefits: [
        "Hỗ trợ 24/7",
        "Trao đổi bằng giọng nói",
        "Tư vấn chăm sóc răng miệng",
      ],
    },
    {
      title: "Đặt Lịch Khám",
      description:
        "Chọn bác sĩ, dịch vụ và thời gian phù hợp để chủ động sắp xếp buổi khám của bạn.",
      icon: CalendarDays,
      href: "/appointments",
      cta: "Đặt lịch ngay",
      benefits: ["Chọn bác sĩ", "Theo dõi xác nhận", "Nhắc lịch tự động"],
    },
  ];
  return (
    <section className="py-14 lg:py-20" aria-labelledby="patient-actions-title">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-blue-700">
            Đồng hành cùng bạn
          </p>
          <h2
            id="patient-actions-title"
            className="mt-2 text-3xl font-bold tracking-tight text-[#101b46]"
          >
            Bạn cần hỗ trợ điều gì?
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-6 text-slate-500">
          Bắt đầu từ một cuộc trò chuyện hoặc dành thời gian cho một buổi khám.
        </p>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {actions.map(
          ({ title, description, icon: Icon, href, cta, benefits }) => (
            <article
              key={href}
              className="group relative overflow-hidden rounded-[24px] border border-blue-100 bg-white p-7 transition duration-300 hover:-translate-y-1 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-900/5 sm:p-9"
            >
              <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-[#eef2ff] text-[#2547e8]">
                <Icon className="size-7" />
              </div>
              <h3 className="text-2xl font-bold tracking-tight text-[#101b46]">
                {title}
              </h3>
              <p className="mt-3 max-w-lg text-sm leading-7 text-slate-500">
                {description}
              </p>
              <ul className="my-6 flex flex-wrap gap-x-5 gap-y-2">
                {benefits.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-1.5 text-xs text-slate-600"
                  >
                    <Check className="size-3.5 text-blue-600" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href={href}
                className="inline-flex items-center gap-3 text-sm font-bold text-[#2547e8] after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
              >
                {cta}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </article>
          ),
        )}
      </div>
    </section>
  );
}
