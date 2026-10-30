-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NOVEDAD', 'SISTEMA');

-- DropIndex
DROP INDEX "Animal_calvingId_idx";

-- AlterTable
ALTER TABLE "Activity" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updateDate" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Animal" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updateDate" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Corral" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "lastUpdate" DROP DEFAULT;

-- AlterTable
ALTER TABLE "CustomRole" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PasswordResetToken" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "RolePermission" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "id" DROP DEFAULT,
ALTER COLUMN "updateDate" DROP DEFAULT;

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "actorId" UUID,
    "noveltyId" UUID,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_noveltyId_fkey" FOREIGN KEY ("noveltyId") REFERENCES "Novelty"("id") ON DELETE SET NULL ON UPDATE CASCADE;
