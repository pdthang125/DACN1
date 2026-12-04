import type { Gender } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";

export interface CreateDoctorInput {
  userId: string;
  name: string;
  phone: string;
  speciality: string;
  gender: Gender;
  isActive: boolean;
  bio?: string;
  imageUrl?: string;
}

export async function createDoctorService(input: CreateDoctorInput) {
  await requireRole("ADMIN");

  if (
    !input.userId ||
    !input.name.trim() ||
    !input.phone.trim() ||
    !input.speciality.trim()
  ) {
    throw new Error("DOCTOR_INFORMATION_REQUIRED");
  }

  return prisma.$transaction(async (tx) => {
    // Tuần tự hóa các yêu cầu cấp quyền cho cùng tài khoản.
    await tx.$queryRaw`
      SELECT id
      FROM public.users
      WHERE id = ${input.userId}
      FOR UPDATE
    `;

    const user = await tx.user.findUnique({
      where: { id: input.userId },
    });

    if (!user) throw new Error("USER_NOT_FOUND");

    // Tránh vô tình đổi tài khoản admin thành bác sĩ.
    if (user.role === "ADMIN") {
      throw new Error("CANNOT_CONVERT_ADMIN_TO_DOCTOR");
    }

    const linkedDoctor = await tx.doctor.findUnique({
      where: { userId: user.id },
    });

    if (linkedDoctor) {
      throw new Error("USER_ALREADY_HAS_DOCTOR_PROFILE");
    }

    const existingDoctor = await tx.doctor.findUnique({
      where: { email: user.email },
    });

    if (existingDoctor?.userId) {
      throw new Error("DOCTOR_ALREADY_LINKED_TO_ANOTHER_USER");
    }

    const doctor = existingDoctor
      ? await tx.doctor.update({
          where: { id: existingDoctor.id },
          data: { userId: user.id },
        })
      : await tx.doctor.create({
          data: {
            userId: user.id,
            email: user.email,
            name: input.name.trim(),
            phone: input.phone.trim(),
            speciality: input.speciality.trim(),
            gender: input.gender,
            isActive: input.isActive,
            bio: input.bio?.trim() || null,
            imageUrl: input.imageUrl || "/doctor/doctor1.png",
          },
        });

    await tx.user.update({
      where: { id: user.id },
      data: { role: "DOCTOR" },
    });

    return doctor;
  });
}
export async function getEligibleDoctorUsersService() {
  await requireRole("ADMIN");

  return prisma.user.findMany({
    where: {
      role: { in: ["PATIENT", "DOCTOR"] },
      doctorProfile: { is: null },
    },
    select: {
      id: true,
      email: true,
    },
    orderBy: { email: "asc" },
  });
}