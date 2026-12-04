"use client";

import { SignOutButton } from "@clerk/nextjs";
import { LogOut } from "lucide-react";

export default function Sidebar() {
  return (
    <aside className="fixed left-0 top-0 h-screen w-[280px] bg-white border-r border-slate-200 shadow-sm flex flex-col">
      {/* Logo */}
      <div className="h-24 border-b border-slate-100 flex items-center px-8">
        <div>
          <h1 className="text-3xl font-black text-blue-600">SmileCare</h1>

          <p className="text-sm text-slate-400 font-medium">
            Hệ thống quản trị
          </p>
        </div>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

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
          <p className="font-bold text-slate-900">Quản trị viên</p>

          <p className="text-sm text-slate-500">Quản trị hệ thống</p>
        </div>
      </div>
    </aside>
  );
}
