-- CreateEnum
CREATE TYPE "AnimalCategory" AS ENUM ('TORO', 'VACA', 'NOVILLO', 'VAQUILLONA', 'TERNERO', 'TERNERA');

-- AlterTable
ALTER TABLE "Animal" ADD COLUMN     "birthDate" TIMESTAMP(3),
ADD COLUMN     "breed" TEXT,
ADD COLUMN     "category" "AnimalCategory";
