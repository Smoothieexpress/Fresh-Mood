-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "pausedAt" TIMESTAMP(3),
ADD COLUMN     "totalDeliveries" INTEGER NOT NULL DEFAULT 0;
