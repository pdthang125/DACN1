"use client";

import {
  UserButton,
  useUser,
  SignedIn,
  SignedOut,
  SignInButton,
} from "@clerk/nextjs";
import { CalendarIcon, HomeIcon, MicIcon, FileText } from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

function Navbar({ tone = "blue" }: { tone?: "blue" | "light" }) {
  const light = tone === "light";
  const { user } = useUser();
  const pathname = usePathname();

  return (
    <nav
      className={`fixed left-0 right-0 top-0 z-50 h-16 border-b px-6 ${light ? "border-blue-100 bg-white/95 shadow-sm backdrop-blur-md" : "border-white/10 bg-[#1d4ed8] shadow-lg shadow-blue-900/20"}`}
    >
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4">
        {/* LOGO */}
        <div className="flex min-w-0 items-center gap-4 lg:gap-8">
          <NextLink
            href="/dashboard"
            aria-label="SmileCare — Trang chủ"
            className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500"
          >
            <div
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#2547e8] transition-colors group-hover:bg-blue-800"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                className="block shrink-0"
                aria-hidden="true"
              >
                <path
                  d="M12 2C9.5 2 7.5 3.5 6 5C4.5 6.5 4 8 4 10C4 12.5 5 14.5 5.5 16.5C6 18.5 6 21 8 22C9.5 22 10 20 10.5 18.5C11 17 11.5 16 12 16C12.5 16 13 17 13.5 18.5C14 20 14.5 22 16 22C18 21 18 18.5 18.5 16.5C19 14.5 20 12.5 20 10C20 8 19.5 6.5 18 5C16.5 3.5 14.5 2 12 2Z"
                  fill="white"
                />
              </svg>
            </div>
            <span
              className={`text-xl font-black tracking-tight ${light ? "text-[#101b46]" : "text-white"}`}
            >
              Smile
              <span className={light ? "text-[#2547e8]" : "text-blue-200"}>
                Care
              </span>
            </span>
          </NextLink>

          <div className="hidden md:flex items-center gap-1">
            {[
              { href: "/dashboard", icon: HomeIcon, label: "Trang chủ" },
              { href: "/appointments", icon: CalendarIcon, label: "Lịch hẹn" },
              { href: "/medical-history", icon: FileText, label: "Bệnh án" },
              { href: "/voice", icon: MicIcon, label: "Trợ lý AI" },
            ].map(({ href, icon: Icon, label }) => {
              const isActive = pathname === href;
              return (
                <NextLink
                  key={href}
                  href={href}
                  className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2 py-2 text-sm font-bold transition-all lg:px-4 ${
                    isActive
                      ? light
                        ? "bg-blue-50 text-blue-700"
                        : "bg-white text-blue-700 shadow-md"
                      : light
                        ? "text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                        : "text-blue-100 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${isActive ? "text-blue-600" : ""}`}
                  />
                  <span>{label}</span>
                </NextLink>
              );
            })}
          </div>
        </div>

        {/* RIGHT SECTION */}
        <div className="flex shrink-0 items-center gap-4">
          <SignedOut>
            <SignInButton mode="modal">
              <button className="rounded-xl bg-white px-5 py-2 font-bold text-blue-700 shadow-lg transition hover:scale-105">
                Đăng nhập
              </button>
            </SignInButton>
          </SignedOut>

          <SignedIn>
            <div className="flex items-center gap-3">
              <div className="mr-2 hidden max-w-36 flex-col items-end xl:flex">
                <span
                  className={`max-w-full truncate text-sm font-black leading-tight ${light ? "text-slate-800" : "text-white"}`}
                >
                  {user?.firstName} {user?.lastName}
                </span>

                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${light ? "text-slate-500" : "text-blue-200"}`}
                >
                  Thành viên Bạc
                </span>
              </div>

              <div
                className={`size-10 shrink-0 rounded-full border-2 p-0.5 ${light ? "border-blue-100 bg-white shadow-sm" : "border-white/20 shadow-lg"}`}
              >
                <UserButton
                  appearance={{
                    elements: {
                      userButtonAvatarBox: "size-full",
                    },
                  }}
                />
              </div>
            </div>
          </SignedIn>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
