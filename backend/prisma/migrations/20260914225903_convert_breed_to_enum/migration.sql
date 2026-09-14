/*
  Warnings:

  - The `breed` column on the `Animal` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "AnimalBreed" AS ENUM ('HOLSTEIN', 'JERSEY', 'PARDO_SUIZO', 'GYR', 'ANGUS', 'HEREFORD', 'BRAHMAN', 'NELORE', 'CHAROLAIS', 'LIMOUSIN', 'SIMMENTAL', 'CRIOLLO', 'SANTA_GERTRUDIS', 'BRANGUS', 'SIMBRAH');

-- AlterTable
ALTER TABLE "Animal" DROP COLUMN "breed",
ADD COLUMN     "breed" "AnimalBreed";
