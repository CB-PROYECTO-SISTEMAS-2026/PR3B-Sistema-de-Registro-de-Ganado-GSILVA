CREATE TYPE "ActivityCategory" AS ENUM ('WEIGHING', 'PREGNANCY_CHECK', 'VACCINATION', 'GENERAL', 'CALVING');

ALTER TABLE "Activity" ADD COLUMN "category" "ActivityCategory" NOT NULL DEFAULT 'GENERAL';

CREATE TABLE "ActivityCorral" (
  "activityId" UUID NOT NULL,
  "corralId" UUID NOT NULL,
  CONSTRAINT "ActivityCorral_pkey" PRIMARY KEY ("activityId", "corralId"),
  CONSTRAINT "ActivityCorral_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ActivityCorral_corralId_fkey" FOREIGN KEY ("corralId") REFERENCES "Corral"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ActivityCorral_corralId_idx" ON "ActivityCorral"("corralId");

CREATE TABLE "CustomRole" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "description" TEXT,
  "ownerId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CustomRole_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CustomRole_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CustomRole_ownerId_name_key" ON "CustomRole"("ownerId", "name");
CREATE INDEX "CustomRole_ownerId_idx" ON "CustomRole"("ownerId");

CREATE TABLE "RolePermission" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "roleId" UUID NOT NULL,
  "permission" TEXT NOT NULL,
  CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "CustomRole"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RolePermission_roleId_permission_key" ON "RolePermission"("roleId", "permission");

ALTER TABLE "User" ADD COLUMN "customRoleId" UUID;
ALTER TABLE "User" ADD CONSTRAINT "User_customRoleId_fkey" FOREIGN KEY ("customRoleId") REFERENCES "CustomRole"("id") ON DELETE SET NULL ON UPDATE CASCADE;
