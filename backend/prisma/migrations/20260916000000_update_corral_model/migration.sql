-- Update Corral model to match the new domain fields

-- DropForeignKey
ALTER TABLE "Corral" DROP CONSTRAINT "Corral_userId_fkey";

-- Rename columns to the new Spanish names
ALTER TABLE "Corral" RENAME COLUMN "name" TO "nombre";
ALTER TABLE "Corral" RENAME COLUMN "size" TO "hectareas";
ALTER TABLE "Corral" RENAME COLUMN "capacity" TO "capacidadMaxima";
ALTER TABLE "Corral" RENAME COLUMN "registerDate" TO "createdAt";
ALTER TABLE "Corral" RENAME COLUMN "updateDate" TO "updatedAt";

-- Align column types with the Prisma schema
ALTER TABLE "Corral"
  ALTER COLUMN "hectareas" TYPE DOUBLE PRECISION USING "hectareas"::DOUBLE PRECISION;

-- Drop legacy columns that are no longer part of the model
ALTER TABLE "Corral"
  DROP COLUMN "status",
  DROP COLUMN "userId";
