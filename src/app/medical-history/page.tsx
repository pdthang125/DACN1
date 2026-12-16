import Navbar from "@/components/Navbar";
import PatientMedicalHistory from "@/components/appointments/PatientMedicalHistory";
import { requirePageRole } from "@/lib/authz";

export default async function MedicalHistoryPage() {
  await requirePageRole("PATIENT");
  return (
    <main className="min-h-screen bg-slate-50">
      <Navbar />
      <PatientMedicalHistory />
    </main>
  );
}
