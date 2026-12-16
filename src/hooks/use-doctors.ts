"use client";

import { createDoctor, getAvailableDoctors, getDoctors, getEligibleDoctorUsers, updateDoctor } from "@/lib/actions/doctors";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export function useGetDoctors() {
  const result = useQuery({
    queryKey: ["getDoctors"],
    queryFn: getDoctors,
  });

  return result;
}

export function useCreateDoctor() {
  const queryClient = useQueryClient();

  const result = useMutation({
    mutationFn: createDoctor,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["getDoctors"] }),
        queryClient.invalidateQueries({ queryKey: ["getAvailableDoctors"] }),
        queryClient.invalidateQueries({ queryKey: ["eligibleDoctorUsers"] }),
      ]);
    },
    onError: (error) => console.log("Error while  creating a doctor"),
  });

  return result;
}
export function useEligibleDoctorUsers(enabled: boolean) {
  return useQuery({
    queryKey: ["eligibleDoctorUsers"],
    queryFn: getEligibleDoctorUsers,
    enabled,
  });
}
export function useUpdateDoctor() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateDoctor,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["getDoctors"] }),
        queryClient.invalidateQueries({ queryKey: ["getAvailableDoctors"] }),
      ]);
    },
    onError: (error) => console.error("Failed to update doctor:", error),
  });
}

export function useAvailableDoctors() {
  const result = useQuery({
    queryKey: ["getAvailableDoctors"],
    queryFn: getAvailableDoctors,
  });

  return result;
}
