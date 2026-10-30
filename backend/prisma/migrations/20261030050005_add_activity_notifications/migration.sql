-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'ACTIVIDAD';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "activityId" UUID;
