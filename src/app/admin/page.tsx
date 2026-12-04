import { requirePageRole } from "@/lib/authz";
import { redirect } from "next/navigation";

export default async function AdminPage() {
  await requirePageRole("ADMIN");
  redirect("/dashboard/admin");
}
