import { auth } from "@clerk/nextjs/server";
import { type AppointmentStatus, type Prisma, TimeOffType } from "@prisma/client";
import { isDoctorFreeFor } from "@/lib/services/appointments.service";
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

const ACTIVE_STATUSES = [
	"PENDING_PAYMENT",
	"CONFIRMED",
	"RESCHEDULE_PENDING",
	"IN_PROGRESS",
] as const satisfies AppointmentStatus[];

const TIME_OFF_LABELS: Record<TimeOffType, string> = {
	VACATION: "nghỉ phép",
	SICK_LEAVE: "nghỉ ốm",
	CONFERENCE: "đi hội thảo",
	PERSONAL: "việc cá nhân",
	HOLIDAY: "nghỉ lễ",
};

export type SubstituteCandidate = {
	id: string;
	name: string;
	speciality: string;
	sameSpeciality: boolean;
};

function formatVietnamTime(date: Date) {
	return date.toLocaleString("vi-VN", {
		timeZone: "Asia/Ho_Chi_Minh",
		hour: "2-digit",
		minute: "2-digit",
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	});
}

function parseTimeOffInput(input: {
	type: TimeOffType;
	start: string;
	end: string;
	reason: string;
}) {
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
	return { startAt, endAt };
}

/** Bác sĩ đang trống ca trong giờ của lịch hẹn, cùng chuyên khoa xếp trước. */
async function findSubstitutes(
	db: Prisma.TransactionClient,
	doctor: { id: string; speciality: string },
	appointment: { startAt: Date; endAt: Date },
): Promise<SubstituteCandidate[]> {
	const others = await db.doctor.findMany({
		where: { isActive: true, id: { not: doctor.id } },
		select: { id: true, name: true, speciality: true },
	});
	const candidates: SubstituteCandidate[] = [];
	for (const other of others) {
		if (await isDoctorFreeFor(db, other.id, appointment.startAt, appointment.endAt)) {
			candidates.push({ ...other, sameSpeciality: other.speciality === doctor.speciality });
		}
	}
	return candidates.sort(
		(a, b) =>
			Number(b.sameSpeciality) - Number(a.sameSpeciality) ||
			a.name.localeCompare(b.name, "vi"),
	);
}

/**
 * Lưu lịch nghỉ. Nếu trùng lịch hẹn mà chưa có `assignments` thì trả về danh sách
 * lịch bị ảnh hưởng kèm bác sĩ có thể nhận ca. `assignments[appointmentId]` là id
 * bác sĩ nhận ca, hoặc null để phòng khám hủy lịch và hoàn cọc.
 */
export async function createOwnTimeOff(input: {
	type: TimeOffType;
	start: string;
	end: string;
	reason: string;
	assignments?: Record<string, string | null>;
}) {
	const doctor = await requireOwnDoctor();
	const { startAt, endAt } = parseTimeOffInput(input);
	const overlap = {
		doctorId: doctor.id,
		startAt: { lt: endAt },
		endAt: { gt: startAt },
	};
	const assignments = input.assignments ?? null;

	const preview = await prisma.appointment.findMany({
		where: { ...overlap, status: { in: [...ACTIVE_STATUSES] } },
		select: {
			id: true,
			startAt: true,
			endAt: true,
			status: true,
			patient: { select: { fullName: true } },
			service: { select: { name: true } },
		},
		orderBy: { startAt: "asc" },
	});
	if (preview.some((a) => a.status === "IN_PROGRESS"))
		throw new Error("APPOINTMENT_IN_PROGRESS");
	if (preview.length && (!assignments || preview.some((a) => !(a.id in assignments)))) {
		const conflicts = [];
		for (const appointment of preview) {
			const candidates = await findSubstitutes(prisma, doctor, appointment);
			conflicts.push({
				...appointment,
				candidates,
				suggestedDoctorId: candidates[0]?.id ?? null,
			});
		}
		return { saved: false as const, conflicts };
	}

	const substituteIds = [
		...new Set(
			preview
				.map((a) => assignments?.[a.id])
				.filter((id): id is string => !!id),
		),
	];
	if (substituteIds.includes(doctor.id)) throw new Error("INVALID_SUBSTITUTE");
	const substitutes = await prisma.doctor.findMany({
		where: { id: { in: substituteIds }, isActive: true },
		select: { id: true, name: true, userId: true, defaultRoomId: true },
	});
	if (substitutes.length !== substituteIds.length) throw new Error("INVALID_SUBSTITUTE");
	const substituteById = new Map(substitutes.map((s) => [s.id, s]));

	return prisma.$transaction(
		async (tx) => {
			// Khóa mọi bác sĩ liên quan theo thứ tự id để hai lượt báo nghỉ không deadlock.
			for (const id of [doctor.id, ...substituteIds].sort()) {
				await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${`booking:${id}`}, 0))`;
			}
			if (await tx.doctorTimeOff.findFirst({ where: { ...overlap, isApproved: true } }))
				throw new Error("TIME_OFF_OVERLAP");

			const conflicts = await tx.appointment.findMany({
				where: { ...overlap, status: { in: [...ACTIVE_STATUSES] } },
				select: {
					id: true,
					startAt: true,
					endAt: true,
					status: true,
					patient: { select: { managedById: true } },
				},
				orderBy: { startAt: "asc" },
			});
			if (conflicts.some((a) => a.status === "IN_PROGRESS"))
				throw new Error("APPOINTMENT_IN_PROGRESS");
			if (conflicts.some((a) => !assignments || !(a.id in assignments)))
				throw new Error("TIME_OFF_CONFLICTS_CHANGED");

			const timeOff = await tx.doctorTimeOff.create({
				data: {
					doctorId: doctor.id,
					type: input.type,
					startAt,
					endAt,
					reason: input.reason.trim(),
					isApproved: true,
				},
			});

			let reassigned = 0;
			let cancelled = 0;
			for (const appointment of conflicts) {
				const when = formatVietnamTime(appointment.startAt);
				const substituteId = assignments?.[appointment.id] ?? null;

				if (substituteId) {
					const substitute = substituteById.get(substituteId);
					if (!substitute) throw new Error("INVALID_SUBSTITUTE");
					if (!(await isDoctorFreeFor(tx, substitute.id, appointment.startAt, appointment.endAt)))
						throw new Error("SUBSTITUTE_NOT_AVAILABLE");

					const moved = await tx.appointment.updateMany({
						where: { id: appointment.id, doctorId: doctor.id, status: appointment.status },
						data: { doctorId: substitute.id, roomId: substitute.defaultRoomId },
					});
					if (moved.count === 0) throw new Error("TIME_OFF_CONFLICTS_CHANGED");

					await tx.notification.create({
						data: {
							userId: appointment.patient.managedById,
							type: "SYSTEM",
							title: "Lịch hẹn đổi bác sĩ",
							message: `BS. ${doctor.name} vắng mặt nên lịch hẹn lúc ${when} được chuyển cho BS. ${substitute.name}. Thời gian khám không đổi.`,
							link: "/appointments",
						},
					});
					if (substitute.userId) {
						await tx.notification.create({
							data: {
								userId: substitute.userId,
								type: "SYSTEM",
								title: "Bạn được giao thêm ca khám",
								message: `Nhận ca lúc ${when} từ BS. ${doctor.name}.`,
								link: "/dashboard/doctor",
							},
						});
					}
					await tx.auditLog.create({
						data: {
							userId: doctor.userId,
							action: "APPOINTMENT_REASSIGNED",
							entityType: "Appointment",
							entityId: appointment.id,
							details: { fromDoctorId: doctor.id, toDoctorId: substitute.id, timeOffId: timeOff.id },
						},
					});
					reassigned++;
					continue;
				}

				// Không ai nhận ca: phòng khám hủy lịch. Khóa payment trước, cùng thứ tự với webhook.
				await tx.$queryRaw`SELECT id FROM payments WHERE "appointmentId" = ${appointment.id} FOR UPDATE`;
				const payment = await tx.payment.findUnique({
					where: { appointmentId: appointment.id },
					select: { status: true },
				});
				if (appointment.status === "PENDING_PAYMENT" && payment?.status === "PAID")
					throw new Error("TIME_OFF_CONFLICTS_CHANGED");

				const result = await tx.appointment.updateMany({
					where: { id: appointment.id, status: appointment.status },
					data: {
						status: "CANCELLED",
						cancelledAt: new Date(),
						cancelledByRole: "DOCTOR",
						cancellationReason: `Bác sĩ ${TIME_OFF_LABELS[input.type]}, không có bác sĩ thay thế`,
					},
				});
				if (result.count === 0) throw new Error("TIME_OFF_CONFLICTS_CHANGED");

				let refundRequested = false;
				if (payment?.status === "PENDING") {
					await tx.payment.updateMany({
						where: { appointmentId: appointment.id, status: "PENDING" },
						data: { status: "FAILED" },
					});
				} else if (payment?.status === "PAID") {
					const refund = await tx.payment.updateMany({
						where: { appointmentId: appointment.id, status: "PAID", refundStatus: null },
						data: { refundStatus: "PENDING", refundRequestedAt: new Date() },
					});
					refundRequested = refund.count > 0;
				}

				await tx.notification.create({
					data: {
						userId: appointment.patient.managedById,
						type: "APPOINTMENT_CANCELLED",
						title: "Lịch hẹn bị hủy do bác sĩ vắng mặt",
						message:
							`Lịch hẹn lúc ${when} với BS. ${doctor.name} đã bị hủy vì không có bác sĩ thay thế. Vui lòng đặt lịch mới.` +
							(refundRequested ? " Tiền cọc sẽ được phòng khám hoàn lại." : ""),
						link: "/appointments",
					},
				});
				await tx.auditLog.create({
					data: {
						userId: doctor.userId,
						action: "APPOINTMENT_CANCELLED_BY_TIME_OFF",
						entityType: "Appointment",
						entityId: appointment.id,
						details: { doctorId: doctor.id, timeOffId: timeOff.id, refundRequested },
					},
				});
				cancelled++;
			}

			return { saved: true as const, reassigned, cancelled };
		},
		{ timeout: 20_000 },
	);
}
