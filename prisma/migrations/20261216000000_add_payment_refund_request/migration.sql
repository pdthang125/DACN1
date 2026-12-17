-- AlterTable
ALTER TABLE "public"."payments" ADD COLUMN     "refundRequestedAt" TIMESTAMP(3),
ADD COLUMN     "refundStatus" "public"."RefundStatus";
