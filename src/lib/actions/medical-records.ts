"use server";

import {
  getDoctorMedicalRecordService,
  getPatientMedicalHistoryService,
  saveMedicalRecordService,
  type SaveMedicalRecordInput,
} from "@/lib/services/medical-records.service";

export async function getDoctorMedicalRecord(appointmentId: string) {
  return getDoctorMedicalRecordService(appointmentId);
}

export async function saveMedicalRecord(input: SaveMedicalRecordInput) {
  return saveMedicalRecordService(input);
}

export async function getPatientMedicalHistory() {
  return getPatientMedicalHistoryService();
}
