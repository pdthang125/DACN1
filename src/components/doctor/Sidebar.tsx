"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  LogOut,
} from "lucide-react";
import { SignOutButton } from "@clerk/nextjs";

const menuItems = [
  {
    title: "Lịch làm việc",
    href: "/dashboard/doctor",
    icon: CalendarDays,
  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-screen w-[280px] bg-white border-r border-slate-200 shadow-sm flex flex-col">
      {/* Logo */}
      <div className="h-24 border-b border-slate-100 flex items-center px-8">
        <div>
          <h1 className="text-3xl font-black text-blue-600">SmileCare</h1>

          <p className="text-sm text-slate-400 font-medium">
            Cổng bác sĩ
          </p>
        </div>
      </div>

      {/* Menu */}
      <nav aria-label="Điều hướng bác sĩ" className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => {
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.title}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-3 px-5 py-4 rounded-2xl transition-all font-semibold ${
                isActive
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-200"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <item.icon className="size-5" />
              {item.title}
            </Link>
          );
        })}
      </nav>
      <div className="px-4 pb-4">
        <SignOutButton redirectUrl="/">
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-2xl px-5 py-4 font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <LogOut className="size-5" aria-hidden="true" />
            Đăng xuất
          </button>
        </SignOutButton>
      </div>
      {/* Bottom profile */}
      <div className="p-4 border-t border-slate-100">
        <div className="bg-slate-100 rounded-3xl p-4">
          <p className="font-bold text-slate-900">Bác sĩ</p>

          <p className="text-sm text-slate-500">Quản lý lịch hẹn</p>
        </div>
      </div>
    </aside>
  );
}
