import ActivityOverview from "@/components/dashboard/ActivityOverview";
import MainActions from "@/components/dashboard/MainActions";
import WelcomeSection from "@/components/dashboard/WelcomeSection";
import DentalHealthOverview from "@/components/dashboard/DentalHealthOverview";
import Navbar from "@/components/Navbar";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const user = await currentUser();
  if (!user) redirect("/");
  return (
    <main className="min-h-screen bg-[#f8faff] text-slate-900">
      <Navbar tone="light" />
      <div className="pt-16">
        <WelcomeSection />
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <DentalHealthOverview />
          <MainActions />
          <ActivityOverview />
        </div>
      </div>
    </main>
  );
}
