-- AlterTable
ALTER TABLE "public"."appointments" ADD COLUMN     "reminded12h" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reminded24h" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reminded6h" BOOLEAN NOT NULL DEFAULT false;
