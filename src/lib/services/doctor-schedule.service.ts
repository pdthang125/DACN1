import { auth } from "@clerk/nextjs/server";
import { TimeOffType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function requireOwnDoctor() {
	const { userId } = await auth();
	if (!userId) throw new Error("UNAUTHORIZED");
	const user = await prisma.user.findUnique({ where: { clerkId: userId } });
	if (user?.role !== "DOCTOR") throw new Error("FORBIDDEN");
	const doctor = await prisma.doctor.findUnique({ where: { userId: user.id } });
	if (!doctor?.isActive) throw new Error("DOCTOR_NOT_AVAILABLE");
	return doctor;
}

export async function getOwnSchedule(date: string) {
	const doctor = await requireOwnDoctor();
	const start = new Date(`${date}T00:00:00+07:00`);
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(start.getTime()))
		throw new Error("INVALID_DATE");
	const end = new Date(start.getTime() + 7 * 86400000);
	const [appointments, timeOffs, schedules] = await Promise.all([
		prisma.appointment.findMany({
			where: {
				doctorId: doctor.id,
				startAt: { lt: end },
				endAt: { gt: start },
			},
			select: {
				id: true,
				startAt: true,
				endAt: true,
				status: true,
				symptom: true,
				patient: { select: { fullName: true } },
				room: { select: { name: true } },
			},
			orderBy: { startAt: "asc" },
		}),
		prisma.doctorTimeOff.findMany({
			where: {
				doctorId: doctor.id,
				startAt: { lt: end },
				endAt: { gt: start },
			},
			orderBy: { startAt: "asc" },
		}),
		prisma.doctorSchedule.findMany({
			where: {
				doctorId: doctor.id,
				isActive: true,
				effectiveFrom: { lte: new Date(`${date}T00:00:00Z`) },
				OR: [
					{ effectiveTo: null },
					{ effectiveTo: { gte: new Date(`${date}T00:00:00Z`) } },
				],
			},
			orderBy: { dayOfWeek: "asc" },
		}),
	]);
	return { doctorName: doctor.name, appointments, timeOffs, schedules };
}

export async function createOwnTimeOff(input: {
	type: TimeOffType;
	start: string;
	end: string;
	reason: string;
	acknowledgeConflicts: boolean;
}) {
	const doctor = await requireOwnDoctor();
	if (!Object.values(TimeOffType).includes(input.type))
		throw new Error("INVALID_TIME_OFF_TYPE");
	const startAt = new Date(`${input.start}:00+07:00`);
	const endAt = new Date(`${input.end}:00+07:00`);
	if (
		!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.start) ||
		!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input.end) ||
		!Number.isFinite(startAt.getTime()) ||
		!Number.isFinite(endAt.getTime()) ||
		endAt <= startAt
	)
		throw new Error("INVALID_TIME_RANGE");
	if (endAt <= new Date()) throw new Error("TIME_OFF_IN_PAST");
	if (!input.reason.trim() || input.reason.length > 1000)
		throw new Error("REASON_REQUIRED");
	return prisma.$transaction(async (tx) => {
		await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${`booking:${doctor.id}`}, 0))`;
		const overlap = {
			doctorId: doctor.id,
			startAt: { lt: endAt },
			endAt: { gt: startAt },
		};
		if (
			await tx.doctorTimeOff.findFirst({
				where: { ...overlap, isApproved: true },
			})
		)
			throw new Error("TIME_OFF_OVERLAP");
		const conflicts = await tx.appointment.findMany({
			where: {
				...overlap,
				status: {
					in: [
						"PENDING_PAYMENT",
						"CONFIRMED",
						"RESCHEDULE_PENDING",
						"IN_PROGRESS",
					],
				},
			},
			select: {
				id: true,
				startAt: true,
				patient: { select: { fullName: true } },
			},
			orderBy: { startAt: "asc" },
		});
		if (conflicts.length && !input.acknowledgeConflicts)
			return { saved: false as const, conflicts };
		await tx.doctorTimeOff.create({
			data: {
				doctorId: doctor.id,
				type: input.type,
				startAt,
				endAt,
				reason: input.reason.trim(),
				isApproved: true,
			},
		});
		return { saved: true as const, conflicts };
	});
}
