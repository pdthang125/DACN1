import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@clerk/nextjs/server";

export async function POST(req: NextRequest) {
  try {
    const { action, params } = await req.json();

    switch (action) {
      // ===== 1. LẤY DANH SÁCH BÁC SĨ ĐANG LÀM VIỆC =====
      case "getDoctors": {
        const doctors = await prisma.doctor.findMany({
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            speciality: true,
            phone: true,
            bio: true,
          },
          orderBy: { name: "asc" },
        });

        return NextResponse.json({
          success: true,
          data: doctors,
        });
      }

      // ===== 2. KIỂM TRA LỊCH TRỐNG =====
      case "getAvailableSlots": {
        const { doctorId, doctorName, date } = params || {};

        if ((!doctorId && !doctorName) || !date) {
          return NextResponse.json({
            success: false,
            error: "Thiếu thông tin bác sĩ hoặc ngày",
          });
        }

        let resolvedDoctorId = doctorId;

        if (!resolvedDoctorId && doctorName) {
          // Làm sạch tên: bỏ prefix "Bác sĩ", "bs", "dr" ...
          const cleanName = doctorName
            .replace(/^(bác sĩ|bacsi|bs\.?|dr\.?)\s*/i, "")
            .trim();

          let doctorByName = await prisma.doctor.findFirst({
            where: { name: { contains: cleanName, mode: "insensitive" }, isActive: true },
            select: { id: true },
          });

          // Không thấy thì thử từng từ trong tên
          if (!doctorByName) {
            const nameParts = cleanName.split(/\s+/).filter(Boolean);
            for (const part of nameParts.reverse()) {
              if (part.length < 2) continue;
              doctorByName = await prisma.doctor.findFirst({
                where: { name: { contains: part, mode: "insensitive" }, isActive: true },
                select: { id: true },
              });
              if (doctorByName) break;
            }
          }

          if (doctorByName) {
            resolvedDoctorId = doctorByName.id;
          }
        }

        if (!resolvedDoctorId) {
          return NextResponse.json({
            success: false,
            error: "Không tìm thấy bác sĩ này trong hệ thống.",
          });
        }

        const parsedDate = new Date(date);
        if (isNaN(parsedDate.getTime())) {
          return NextResponse.json({
            success: false,
            error: `Định dạng ngày không hợp lệ: "${date}". Vui lòng dùng định dạng YYYY-MM-DD (ví dụ: 2026-06-15)`,
          });
        }

        const bookedAppointments = await prisma.appointment.findMany({
          where: {
            doctorId: resolvedDoctorId,
            date: parsedDate,
            status: {
              in: ["CONFIRMED", "COMPLETED"],
            },
          },
          select: {
            time: true,
          },
        });

        const bookedTimes = bookedAppointments.map((a) => a.time);

        const allSlots = [
          "09:00",
          "09:30",
          "10:00",
          "10:30",
          "11:00",
          "11:30",
          "14:00",
          "14:30",
          "15:00",
          "15:30",
          "16:00",
          "16:30",
        ];

        const availableSlots = allSlots.filter(
          (s) => !bookedTimes.includes(s)
        );

        return NextResponse.json({
          success: true,
          data: {
            availableSlots,
            bookedTimes,
          },
        });
      }

      // ===== 3. XEM LỊCH HẸN =====

      case "getMyAppointments": {
        const { userId } = await auth();

        if (!userId) {
          return NextResponse.json({
            success: false,
            error: "Anh/Chị cần đăng nhập để xem lịch hẹn ạ.",
          });
        }

        const user = await prisma.user.findUnique({
          where: {
            clerkId: userId,
          },
        });

        if (!user) {
          return NextResponse.json({
            success: false,
            error: "Không tìm thấy thông tin người dùng.",
          });
        }

        const appointments = await prisma.appointment.findMany({
          where: {
            userId: user.id,
          },

          include: {
            doctor: {
              select: {
                name: true,
                speciality: true,
              },
            },
          },

          orderBy: [
            {
              date: "asc",
            },
            {
              time: "asc",
            },
          ],
        });

        const formattedAppointments = appointments.map((a) => ({
          id: a.id,
          doctorName: a.doctor.name,
          doctorSpeciality: a.doctor.speciality,
          date: a.date.toISOString().split("T")[0],
          time: a.time,
          reason: a.reason || "Khám tổng quát",
          status: a.status,
          phoneNumber: a.phoneNumber,
          symptom: a.symptom,
        }));

        return NextResponse.json({
          success: true,
          data: formattedAppointments,
        });
      }

      // ===== 4. ĐẶT LỊCH KHÁM =====
      // Đặt lịch phải qua /appointments để chống trùng giờ và thu cọc.
      case "bookAppointment": {
        return NextResponse.json({
          success: false,
          error:
            "Anh/Chị vui lòng đặt lịch tại mục 'Lịch hẹn' trên thanh menu để chọn dịch vụ và thanh toán cọc ạ.",
        });
      }

      default:
        return NextResponse.json({
          success: false,
          error: "Hành động không hợp lệ",
        });
    }
  } catch (error) {
    console.error("Chat Actions Error:", error);

    return NextResponse.json({
      success: false,
      error: "Đã xảy ra lỗi hệ thống",
    });
  }
}