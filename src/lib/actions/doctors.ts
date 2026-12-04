"use server";

import {
  Gender,
} from "@prisma/client";
import { getEligibleDoctorUsersService } from "@/lib/services/doctors.service";

import { prisma } from "../prisma";

import { generateAvatar } from "../utils";

import { revalidatePath } from "next/cache";
import { type CreateDoctorInput, createDoctorService } from "../services/doctors.service";

export async function getDoctors() {
  try {
    const doctors =
      await prisma.doctor.findMany({
        include: {
          _count: {
            select: {
              appointments: true,
            },
          },
        },

        orderBy: {
          createdAt: "desc",
        },
      });

    return doctors.map(
      (doctor) => ({
        ...doctor,

        appointmentCount:
          doctor._count
            .appointments,
      })
    );
  } catch (error) {
    console.log(
      "Error fetching doctors:",
      error
    );

    throw new Error(
      "Failed to fetch doctors"
    );
  }
}

export async function createDoctor(input: CreateDoctorInput) {
  const doctor = await createDoctorService(input);

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/admin/doctors");

  return doctor;
}

interface UpdateDoctorInput
  extends Partial<CreateDoctorInput> {
  id: string;
}

export async function updateDoctor(
  input: UpdateDoctorInput
) {
  try {
    if (
      !input.name ||
      !input.email
    ) {
      throw new Error(
        "Name and email are required"
      );
    }

    const currentDoctor =
      await prisma.doctor.findUnique(
        {
          where: {
            id: input.id,
          },

          select: {
            email: true,
          },
        }
      );

    if (!currentDoctor) {
      throw new Error(
        "Doctor not found"
      );
    }

    if (
      input.email !==
      currentDoctor.email
    ) {
      const existingDoctor =
        await prisma.doctor.findUnique(
          {
            where: {
              email:
                input.email,
            },
          }
        );

      if (existingDoctor) {
        throw new Error(
          "A doctor with this email already exists"
        );
      }
    }

    const doctor =
      await prisma.doctor.update({
        where: {
          id: input.id,
        },

        data: {
          name: input.name,

          email:
            input.email,

          phone:
            input.phone,

          speciality:
            input.speciality,

          gender:
            input.gender,

          isActive:
            input.isActive,

          bio: input.bio,

          imageUrl:
            input.imageUrl ||
            "/doctor/doctor1.png",
        },
      });

    revalidatePath(
      "/dashboard/admin"
    );

    return doctor;
  } catch (error) {
    console.error(
      "Error updating doctor:",
      error
    );

    throw new Error(
      "Failed to update doctor"
    );
  }
}

export async function getAvailableDoctors() {
  try {
    const doctors =
      await prisma.doctor.findMany({
        where: {
          isActive: true,
        },

        include: {
          _count: {
            select: {
              appointments: true,
            },
          },
        },

        orderBy: {
          name: "asc",
        },
      });

    return doctors.map(
      (doctor) => ({
        ...doctor,

        appointmentCount:
          doctor._count
            .appointments,
      })
    );
  } catch (error) {
    console.error(
      "Error fetching available doctors:",
      error
    );

    throw new Error(
      "Failed to fetch available doctors"
    );
  }
}

export async function getEligibleDoctorUsers() {
  return getEligibleDoctorUsersService();
}