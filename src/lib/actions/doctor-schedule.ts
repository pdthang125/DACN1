"use server";

import {
	createOwnTimeOff,
	getOwnSchedule,
} from "@/lib/services/doctor-schedule.service";

export async function loadDoctorSchedule(date: string) {
	return getOwnSchedule(date);
}

export async function saveDoctorTimeOff(
	input: Parameters<typeof createOwnTimeOff>[0],
) {
	return createOwnTimeOff(input);
}
