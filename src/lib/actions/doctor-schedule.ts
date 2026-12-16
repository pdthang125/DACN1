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
	// Next.js che thông điệp lỗi ở production nên trả về mã lỗi.
	try {
		return { ok: true as const, result: await createOwnTimeOff(input) };
	} catch (error) {
		console.error("Failed to save time off:", error);
		return {
			ok: false as const,
			error: error instanceof Error ? error.message : "UNKNOWN_ERROR",
		};
	}
}
