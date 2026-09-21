-- CreateEnum
CREATE TYPE "VaccineType" AS ENUM ('BRUCELOSIS', 'FIEBRE_AFTOSA', 'CARBUNCO', 'IBR_DVB', 'LEPTOSPIROSIS', 'CLOSTRIDIOSIS');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "appliedVaccines" "VaccineType"[] DEFAULT ARRAY[]::"VaccineType"[];
