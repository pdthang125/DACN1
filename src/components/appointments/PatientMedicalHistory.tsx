"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, FileText, Stethoscope } from "lucide-react";
import { getPatientMedicalHistory } from "@/lib/actions/medical-records";
import { Button } from "@/components/ui/button";

export default function PatientMedicalHistory() {
  const { user, isSignedIn } = useUser();
  const [patientId, setPatientId] = useState("ALL");
  const query = useQuery({
    queryKey: ["patient-medical-history", user?.id],
    queryFn: getPatientMedicalHistory,
    enabled: !!isSignedIn,
  });
  const visits = query.data ?? [];
  const patients = [
    ...new Map(
      visits.map((visit) => [visit.patient.id, visit.patient]),
    ).values(),
  ];
  const filtered = visits.filter(
    (visit) => patientId === "ALL" || visit.patient.id === patientId,
  );

  return (
    <section className="mx-auto max-w-4xl px-5 pb-16 pt-28">
      <div className="mb-8">
        <p className="text-sm font-semibold text-blue-700">Hồ sơ sức khỏe</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Lịch sử khám & đơn thuốc
        </h1>
        <p className="mt-3 text-slate-500">
          Kết quả các buổi khám đã hoàn thành của bạn và hồ sơ bệnh nhân bạn
          quản lý.
        </p>
      </div>
      {patients.length > 1 && (
        <label className="mb-6 block text-sm font-medium text-slate-700">
          Bệnh nhân
          <select
            value={patientId}
            onChange={(event) => setPatientId(event.target.value)}
            className="ml-3 rounded-xl border border-slate-200 bg-white px-4 py-2"
          >
            <option value="ALL">Tất cả hồ sơ</option>
            {patients.map((patient) => (
              <option key={patient.id} value={patient.id}>
                {patient.fullName}
              </option>
            ))}
          </select>
        </label>
      )}
      {query.isPending ? (
        <p role="status" className="py-10 text-center text-slate-500">
          Đang tải lịch sử khám…
        </p>
      ) : query.isError ? (
        <div role="alert" className="rounded-xl bg-red-50 p-5 text-red-800">
          Không tải được lịch sử khám.{" "}
          <Button variant="ghost" onClick={() => void query.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : !filtered.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
          <FileText className="mx-auto mb-4 size-9 text-slate-400" />
          <p className="font-semibold text-slate-800">
            Chưa có buổi khám đã hoàn thành
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Kết quả sẽ xuất hiện sau khi bác sĩ hoàn thành buổi khám.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((visit) => (
            <article
              id={visit.id}
              key={visit.id}
              className="scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="border-b border-slate-100 bg-slate-50 px-6 py-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-bold text-slate-900">
                    {visit.patient.fullName}
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                    Đã hoàn thành
                  </span>
                </div>
                <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
                  <CalendarDays className="size-4" />
                  {new Date(visit.startAt).toLocaleString("vi-VN", {
                    timeZone: "Asia/Ho_Chi_Minh",
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                  <Stethoscope className="size-4" />
                  Bác sĩ {visit.doctor.name} ·{" "}
                  {visit.service?.name ?? "Khám nha khoa"}
                </p>
              </div>
              {visit.medicalRecord ? (
                <details
                  className="group px-6 py-5"
                  open={filtered.length === 1}
                >
                  <summary className="cursor-pointer font-semibold text-blue-700">
                    Xem kết quả khám & đơn thuốc
                  </summary>
                  <dl className="mt-5 space-y-5 text-sm">
                    <div>
                      <dt className="font-semibold text-slate-900">
                        Chẩn đoán / kết quả khám
                      </dt>
                      <dd className="mt-2 whitespace-pre-wrap break-words leading-6 text-slate-600">
                        {visit.medicalRecord.diagnosis}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-slate-900">
                        Điều trị / hướng dẫn chăm sóc
                      </dt>
                      <dd className="mt-2 whitespace-pre-wrap break-words leading-6 text-slate-600">
                        {visit.medicalRecord.treatment}
                      </dd>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                      <dt className="font-semibold text-blue-900">Đơn thuốc</dt>
                      <dd className="mt-2 whitespace-pre-wrap break-words leading-6 text-slate-700">
                        {visit.medicalRecord.prescription ||
                          "Bác sĩ không kê thuốc cho buổi khám này."}
                      </dd>
                    </div>
                    {visit.medicalRecord.followUpDate && (
                      <div>
                        <dt className="font-semibold">Ngày tái khám</dt>
                        <dd className="mt-2 text-slate-600">
                          {new Date(
                            visit.medicalRecord.followUpDate,
                          ).toLocaleDateString("vi-VN", {
                            timeZone: "Asia/Ho_Chi_Minh",
                          })}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <p className="mt-6 text-xs text-slate-400">
                    Cập nhật{" "}
                    {new Date(visit.medicalRecord.updatedAt).toLocaleString(
                      "vi-VN",
                      { timeZone: "Asia/Ho_Chi_Minh" },
                    )}
                  </p>
                </details>
              ) : (
                <p className="px-6 py-5 text-sm text-slate-500">
                  Bác sĩ chưa cập nhật kết quả cho buổi khám này.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
