-- AlterEnum
ALTER TYPE "AnimalStatus" ADD VALUE IF NOT EXISTS 'INACTIVE';

-- CreateTable
CREATE TABLE "Death" (
    "id" UUID NOT NULL,
    "animalId" UUID NOT NULL,
    "observations" TEXT,
    "cause" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUpdate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,

    CONSTRAINT "Death_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Death_animalId_key" ON "Death"("animalId");
CREATE INDEX "Death_userId_idx" ON "Death"("userId");
CREATE INDEX "Death_date_idx" ON "Death"("date");

ALTER TABLE "Death" ADD CONSTRAINT "Death_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "Animal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Death" ADD CONSTRAINT "Death_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
