import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  // Kiểm tra khóa bảo mật Cron
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const in6Hours = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const in12Hours = new Date(now.getTime() + 12 * 60 * 60 * 1000);
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  // Chỉ lấy các lịch hẹn ĐÃ CỌC (CONFIRMED) trong vòng 24h tới
  const upcomingAppointments = await prisma.appointment.findMany({
    where: {
      status: "CONFIRMED",
      startAt: { gt: now, lte: in24Hours },
      OR: [
        { reminded24h: false },
        { reminded12h: false },
        { reminded6h: false },
      ],
    },
    include: {
      patient: true,
      doctor: true,
      room: true,
    },
  });

  let createdCount = 0;

  for (const appt of upcomingAppointments) {
    let milestone: "24 giờ" | "12 giờ" | "6 giờ" | null = null;
    let updateFlags = {};

    if (appt.startAt <= in6Hours && !appt.reminded6h) {
      milestone = "6 giờ";
      updateFlags = { reminded6h: true, reminded12h: true, reminded24h: true };
    } else if (appt.startAt <= in12Hours && !appt.reminded12h) {
      milestone = "12 giờ";
      updateFlags = { reminded12h: true, reminded24h: true };
    } else if (appt.startAt <= in24Hours && !appt.reminded24h) {
      milestone = "24 giờ";
      updateFlags = { reminded24h: true };
    }

    if (!milestone) continue;

    const timeFormatted = appt.startAt.toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
    });

    // Ghi thông báo vào DB và cập nhật cờ chống lặp cùng lúc
    await prisma.$transaction([
      prisma.notification.create({
        data: {
          userId: appt.patient.managedById,
          type: "APPOINTMENT_REMINDER",
          title: `Sắp đến giờ khám (Còn ${milestone})`,
          message: `Lịch khám của ${appt.patient.fullName} với BS. ${appt.doctor.name} sẽ bắt đầu lúc ${timeFormatted}${appt.room ? ` tại ${appt.room.name}` : ""}.`,
          link: "/appointments",
        },
      }),
      prisma.appointment.update({
        where: { id: appt.id },
        data: updateFlags,
      }),
    ]);

    createdCount++;
  }

  return NextResponse.json({ success: true, createdCount });
}