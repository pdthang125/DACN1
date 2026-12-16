"use server";
import { requireRole } from "@/lib/authz";

import {
  Gender,
} from "@prisma/client";
import { getEligibleDoctorUsersService, updateDoctorService, UpdateDoctorInput, getAvailableDoctorsService } from "@/lib/services/doctors.service";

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


export async function updateDoctor(input: UpdateDoctorInput) {
  return updateDoctorService(input);
}
export async function getAvailableDoctors() {
  return getAvailableDoctorsService();
}

export async function getEligibleDoctorUsers() {
  return getEligibleDoctorUsersService();
}
