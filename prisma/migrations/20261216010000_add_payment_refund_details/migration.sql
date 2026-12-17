-- AlterTable
ALTER TABLE "public"."payments" ADD COLUMN     "refundNote" TEXT,
ADD COLUMN     "refundedAt" TIMESTAMP(3);
