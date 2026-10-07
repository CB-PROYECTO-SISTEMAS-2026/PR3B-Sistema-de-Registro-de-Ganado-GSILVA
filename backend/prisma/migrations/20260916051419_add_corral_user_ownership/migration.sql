/*
  Warnings:

  - Added the required column `userId` to the `Corral` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Corral" ADD COLUMN     "userId" UUID NOT NULL;

-- AddForeignKey
ALTER TABLE "Corral" ADD CONSTRAINT "Corral_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
