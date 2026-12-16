import { requireOwnDoctor } from "@/lib/services/doctor-schedule.service";
import DoctorSchedule from "@/components/doctor/DoctorSchedule";

export default async function DoctorPage() {
	await requireOwnDoctor();
	return <DoctorSchedule />;
}
