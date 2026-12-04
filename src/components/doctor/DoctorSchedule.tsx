"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	Clock3,
	Plus,
	X,
} from "lucide-react";
import {
	loadDoctorSchedule,
	saveDoctorTimeOff,
} from "@/lib/actions/doctor-schedule";
import type { TimeOffType } from "@prisma/client";

const types: Record<TimeOffType, string> = {
	VACATION: "Nghỉ phép",
	SICK_LEAVE: "Nghỉ ốm",
	CONFERENCE: "Công tác / hội nghị",
	PERSONAL: "Việc cá nhân / đột xuất",
	HOLIDAY: "Nghỉ lễ",
};
const statuses: Record<string, string> = {
	PENDING_PAYMENT: "Chờ cọc",
	CONFIRMED: "Đã xác nhận",
	RESCHEDULE_PENDING: "Chờ đổi lịch",
	IN_PROGRESS: "Đang khám",
	COMPLETED: "Hoàn thành",
	CANCELLED: "Đã hủy",
	NO_SHOW: "Không đến",
};
const dateKey = (date: Date) =>
	new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Ho_Chi_Minh",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(date);
const clock = (date: Date | string) =>
	new Date(date).toLocaleTimeString("vi-VN", {
		timeZone: "Asia/Ho_Chi_Minh",
		hour: "2-digit",
		minute: "2-digit",
	});
const errors: Record<string, string> = {
	TIME_OFF_OVERLAP: "Thời gian này đã có lịch nghỉ.",
	INVALID_TIME_RANGE: "Giờ kết thúc phải sau giờ bắt đầu.",
	TIME_OFF_IN_PAST: "Vui lòng chọn khoảng nghỉ chưa kết thúc.",
	REASON_REQUIRED: "Nhập lý do từ 1 đến 1.000 ký tự.",
};

export default function DoctorSchedule() {
	const [date, setDate] = useState(() => dateKey(new Date()));
	const [selected, setSelected] = useState(date);
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const [conflicts, setConflicts] = useState<
		Awaited<ReturnType<typeof saveDoctorTimeOff>>["conflicts"]
	>([]);
	const [acknowledged, setAcknowledged] = useState(false);
	const [form, setForm] = useState({
		type: "SICK_LEAVE" as TimeOffType,
		start: "",
		end: "",
		reason: "",
	});
	const client = useQueryClient();
	const query = useQuery({
		queryKey: ["own-doctor-schedule", date],
		queryFn: () => loadDoctorSchedule(date),
		refetchInterval: 30000,
	});
	const days = Array.from(
		{ length: 7 },
		(_, index) =>
			new Date(new Date(`${date}T00:00:00+07:00`).getTime() + index * 86400000),
	);
	const visits =
		query.data?.appointments.filter(
			(appointment) => dateKey(new Date(appointment.startAt)) === selected,
		) ?? [];
	function move(days: number) {
		const next = dateKey(
			new Date(new Date(`${date}T00:00:00+07:00`).getTime() + days * 86400000),
		);
		setDate(next);
		setSelected(next);
	}
	function edit(value: Partial<typeof form>) {
		setForm((current) => ({ ...current, ...value }));
		setConflicts([]);
		setAcknowledged(false);
		setMessage("");
	}
	async function submit(event: React.FormEvent) {
		event.preventDefault();
		setBusy(true);
		setMessage("");
		try {
			const result = await saveDoctorTimeOff({
				...form,
				acknowledgeConflicts: acknowledged,
			});
			if (!result.saved) {
				setConflicts(result.conflicts);
				return;
			}
			setOpen(false);
			setMessage(
				"Đã cập nhật lịch nghỉ. Các lịch hẹn bị ảnh hưởng cần được liên hệ để đổi lịch.",
			);
			await client.invalidateQueries({ queryKey: ["own-doctor-schedule"] });
		} catch (error) {
			setMessage(
				errors[error instanceof Error ? error.message : ""] ??
					"Chưa lưu được lịch nghỉ. Vui lòng thử lại.",
			);
		} finally {
			setBusy(false);
		}
	}
	return (
		<main className="min-h-screen bg-slate-50 text-slate-900">
			<header className="border-b bg-white px-5 py-5">
				<div className="mx-auto flex max-w-7xl items-center gap-3">
					<CalendarDays className="text-blue-700" />
					<span className="font-bold">SmileCare</span>
					<span className="ml-auto text-sm text-slate-500">Cổng bác sĩ</span>
				</div>
			</header>
			<div className="mx-auto max-w-7xl space-y-7 px-5 py-8">
				<div className="flex flex-wrap items-center justify-between gap-4">
					<div>
						<p className="text-sm text-slate-500">{query.data?.doctorName}</p>
						<h1 className="mt-1 text-3xl font-bold">Lịch làm việc của tôi</h1>
					</div>
					<button
						onClick={() => {
							setOpen(true);
							setMessage("");
							setConflicts([]);
							setAcknowledged(false);
						}}
						className="flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white"
					>
						<Plus size={18} /> Đăng ký nghỉ
					</button>
				</div>
				{message && !open && (
					<p
						role="status"
						className="rounded-xl border border-blue-200 bg-blue-50 p-4"
					>
						{message}
					</p>
				)}
				<div className="flex flex-wrap items-center gap-3">
					<button
						aria-label="Bảy ngày trước"
						onClick={() => move(-7)}
						className="rounded-lg border bg-white p-2"
					>
						<ChevronLeft />
					</button>
					<input
						aria-label="Ngày bắt đầu"
						type="date"
						value={date}
						onChange={(event) => {
							if (event.target.value) {
								setDate(event.target.value);
								setSelected(event.target.value);
							}
						}}
						className="rounded-lg border bg-white p-2"
					/>
					<button
						aria-label="Bảy ngày sau"
						onClick={() => move(7)}
						className="rounded-lg border bg-white p-2"
					>
						<ChevronRight />
					</button>
					<button
						onClick={() => {
							const today = dateKey(new Date());
							setDate(today);
							setSelected(today);
						}}
						className="rounded-lg border bg-white px-4 py-2"
					>
						Hôm nay
					</button>
					<span className="ml-auto text-sm text-slate-500">
						Giờ Việt Nam · GMT+7
					</span>
				</div>
				{query.isPending && <p role="status">Đang tải lịch…</p>}
				{query.isError && (
					<div role="alert">
						Không tải được lịch.{" "}
						<button className="underline" onClick={() => void query.refetch()}>
							Thử lại
						</button>
					</div>
				)}
				{query.data && (
					<>
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
							{days.map((day) => {
								const key = dateKey(day);
								const count = query.data.appointments.filter(
									(appointment) =>
										dateKey(new Date(appointment.startAt)) === key &&
										appointment.status !== "CANCELLED",
								).length;
								const off = query.data.timeOffs.some(
									(item) =>
										item.isApproved &&
										new Date(item.startAt) <
											new Date(day.getTime() + 86400000) &&
										new Date(item.endAt) > day,
								);
								return (
									<button
										key={key}
										aria-pressed={selected === key}
										onClick={() => setSelected(key)}
										className={`min-h-32 rounded-2xl border p-4 text-left ${selected === key ? "border-blue-700 bg-blue-700 text-white" : "border-slate-200 bg-white"}`}
									>
										<p className="text-sm">
											{day.toLocaleDateString("vi-VN", {
												timeZone: "Asia/Ho_Chi_Minh",
												weekday: "short",
											})}
										</p>
										<p className="my-2 text-2xl font-bold">
											{day.toLocaleDateString("vi-VN", {
												timeZone: "Asia/Ho_Chi_Minh",
												day: "2-digit",
												month: "2-digit",
											})}
										</p>
										<p className="text-xs">
											{count} lịch hẹn{off ? " · Có lịch nghỉ" : ""}
										</p>
									</button>
								);
							})}
						</div>
						<div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
							<section className="rounded-2xl border bg-white p-5">
								<h2 className="mb-5 text-lg font-bold">
									Lịch hẹn ngày {selected.split("-").reverse().join("/")}
								</h2>
								{!visits.length && (
									<p className="py-10 text-center text-slate-500">
										Chưa có lịch hẹn trong ngày.
									</p>
								)}
								<div className="divide-y">
									{visits.map((appointment) => (
										<article
											key={appointment.id}
											className="flex flex-wrap gap-4 py-5"
										>
											<div className="w-28 font-semibold text-blue-700">
												{clock(appointment.startAt)}
												<p className="mt-1 text-xs font-normal text-slate-500">
													đến {clock(appointment.endAt)}
												</p>
											</div>
											<div className="flex-1">
												<h3 className="font-semibold">
													{appointment.patient.fullName}
												</h3>
												<p className="mt-1 text-sm text-slate-500">
													{appointment.symptom}
												</p>
												{appointment.room && (
													<p className="mt-2 text-sm">
														{appointment.room.name}
													</p>
												)}
											</div>
											<span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-xs">
												{statuses[appointment.status] ?? appointment.status}
											</span>
										</article>
									))}
								</div>
							</section>
							<aside className="space-y-5">
								<section className="rounded-2xl border bg-white p-5">
									<h2 className="mb-4 flex items-center gap-2 font-bold">
										<Clock3 size={18} />
										Ca làm việc hiện hành
									</h2>
									{!query.data.schedules.length && (
										<p className="text-sm text-slate-500">
											Chưa có ca làm việc.
										</p>
									)}
									{query.data.schedules.map((schedule) => (
										<p
											key={schedule.id}
											className="flex justify-between py-2 text-sm"
										>
											<span>
												{
													[
														"CN",
														"Thứ 2",
														"Thứ 3",
														"Thứ 4",
														"Thứ 5",
														"Thứ 6",
														"Thứ 7",
													][schedule.dayOfWeek]
												}
											</span>
											<span>
												{schedule.startTime}–{schedule.endTime}
											</span>
										</p>
									))}
								</section>
								<section className="rounded-2xl border bg-white p-5">
									<h2 className="mb-4 font-bold">Lịch nghỉ trong 7 ngày</h2>
									{!query.data.timeOffs.length && (
										<p className="text-sm text-slate-500">
											Chưa đăng ký lịch nghỉ.
										</p>
									)}
									{query.data.timeOffs.map((off) => (
										<article
											key={off.id}
											className="mb-3 rounded-xl bg-amber-50 p-3"
										>
											<p className="text-sm font-semibold">
												{types[off.type]} ·{" "}
												{off.isApproved ? "Có hiệu lực" : "Chờ duyệt"}
											</p>
											<p className="mt-1 text-xs">
												{new Date(off.startAt).toLocaleString("vi-VN", {
													timeZone: "Asia/Ho_Chi_Minh",
												})}{" "}
												–{" "}
												{new Date(off.endAt).toLocaleString("vi-VN", {
													timeZone: "Asia/Ho_Chi_Minh",
												})}
											</p>
											<p className="mt-2 break-words text-sm text-slate-600">
												{off.reason}
											</p>
										</article>
									))}
								</section>
							</aside>
						</div>
					</>
				)}
			</div>
			{open && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
					<section
						role="dialog"
						aria-modal="true"
						aria-labelledby="time-off-title"
						className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6"
					>
						<div className="mb-5 flex justify-between">
							<h2 id="time-off-title" className="text-xl font-bold">
								Đăng ký lịch nghỉ
							</h2>
							<button
								disabled={busy}
								aria-label="Đóng"
								onClick={() => setOpen(false)}
							>
								<X />
							</button>
						</div>
						<form onSubmit={submit} className="space-y-4">
							<label className="block text-sm font-medium">
								Loại nghỉ
								<select
									value={form.type}
									onChange={(event) =>
										edit({ type: event.target.value as TimeOffType })
									}
									className="mt-2 w-full rounded-lg border p-3"
								>
									{Object.entries(types).map(([key, label]) => (
										<option key={key} value={key}>
											{label}
										</option>
									))}
								</select>
							</label>
							<label className="block text-sm font-medium">
								Bắt đầu
								<input
									required
									type="datetime-local"
									value={form.start}
									onChange={(event) => edit({ start: event.target.value })}
									className="mt-2 w-full rounded-lg border p-3"
								/>
							</label>
							<label className="block text-sm font-medium">
								Kết thúc
								<input
									required
									type="datetime-local"
									value={form.end}
									onChange={(event) => edit({ end: event.target.value })}
									className="mt-2 w-full rounded-lg border p-3"
								/>
							</label>
							<label className="block text-sm font-medium">
								Lý do
								<textarea
									required
									maxLength={1000}
									value={form.reason}
									onChange={(event) => edit({ reason: event.target.value })}
									className="mt-2 min-h-24 w-full rounded-lg border p-3"
								/>
							</label>
							<p className="text-sm text-slate-500">
								Lịch nghỉ có hiệu lực ngay khi lưu và chặn đặt lịch mới trong
								khoảng này.
							</p>
							{!!conflicts.length && (
								<div className="rounded-xl bg-amber-50 p-4 text-sm">
									<p className="font-bold">
										Có {conflicts.length} lịch hẹn bị ảnh hưởng
									</p>
									<ul className="my-3 space-y-2">
										{conflicts.map((item) => (
											<li key={item.id}>
												{item.patient.fullName} ·{" "}
												{new Date(item.startAt).toLocaleString("vi-VN", {
													timeZone: "Asia/Ho_Chi_Minh",
												})}
											</li>
										))}
									</ul>
									<label className="flex gap-2">
										<input
											required
											type="checkbox"
											checked={acknowledged}
											onChange={(event) =>
												setAcknowledged(event.target.checked)
											}
										/>
										Tôi sẽ liên hệ các bệnh nhân trên để sắp xếp lại lịch.
									</label>
								</div>
							)}
							{message && (
								<p role="alert" className="text-sm text-red-700">
									{message}
								</p>
							)}
							<div className="flex justify-end gap-3 pt-2">
								<button
									type="button"
									disabled={busy}
									onClick={() => setOpen(false)}
									className="rounded-lg border px-4 py-3"
								>
									Hủy
								</button>
								<button
									disabled={busy || (!!conflicts.length && !acknowledged)}
									className="rounded-lg bg-blue-700 px-4 py-3 font-semibold text-white disabled:opacity-50"
								>
									{busy ? "Đang lưu…" : "Lưu lịch nghỉ"}
								</button>
							</div>
						</form>
					</section>
				</div>
			)}
		</main>
	);
}
