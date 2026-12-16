"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRefunds, updateRefundStatus } from "@/lib/actions/refunds";

export const refundKeys = {
  all: ["admin-refunds"] as const,
};

export function useRefunds() {
  return useQuery({
    queryKey: refundKeys.all,
    queryFn: () => getRefunds(),
  });
}

export function useUpdateRefundStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: Parameters<typeof updateRefundStatus>[0]) => {
      const result = await updateRefundStatus(input);
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: refundKeys.all }),
  });
}
