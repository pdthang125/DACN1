import Sidebar from "@/components/admin/Sidebar";
import { requirePageRole } from "@/lib/authz";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageRole("ADMIN");

  return (
    <div className="min-h-screen bg-slate-100 flex">
      <Sidebar />

      <main className="flex-1 ml-[280px] p-8">
        {children}
      </main>
    </div>
  );
}