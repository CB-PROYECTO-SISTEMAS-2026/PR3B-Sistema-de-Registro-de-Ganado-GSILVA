CREATE TYPE "BreedingState" AS ENUM ('SERVICE_RECORDED', 'PREGNANT', 'NOT_PREGNANT', 'CALVED', 'LOSS');
CREATE TYPE "PregnancyCheckMethod" AS ENUM ('RECTAL', 'ULTRASOUND');
CREATE TYPE "PregnancyDiagnosis" AS ENUM ('PREGNANT', 'NOT_PREGNANT');
CREATE TYPE "PregnancyLossType" AS ENUM ('ABORTION', 'EMBRYONIC_LOSS', 'STILLBIRTH', 'OTHER');

ALTER TABLE "Breeding" ADD COLUMN "pregnancyState" "BreedingState" NOT NULL DEFAULT 'SERVICE_RECORDED';
ALTER TABLE "Animal" ADD COLUMN "calvingId" UUID;

CREATE TABLE "Calving" (
    "id" UUID NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "observation" TEXT,
    "status" "ActivityStatus" NOT NULL DEFAULT 'COMPLETED',
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    "breedingId" UUID NOT NULL,
    CONSTRAINT "Calving_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PregnancyCheck" (
    "id" UUID NOT NULL,
    "method" "PregnancyCheckMethod" NOT NULL,
    "diagnosis" "PregnancyDiagnosis" NOT NULL,
    "observation" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    "breedingId" UUID NOT NULL,
    CONSTRAINT "PregnancyCheck_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PregnancyLoss" (
    "id" UUID NOT NULL,
    "type" "PregnancyLossType" NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "probableCause" TEXT,
    "observation" TEXT,
    "status" "ActivityStatus" NOT NULL DEFAULT 'COMPLETED',
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    "breedingId" UUID NOT NULL,
    "activityId" UUID NOT NULL,
    CONSTRAINT "PregnancyLoss_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Calving_breedingId_key" ON "Calving"("breedingId");
CREATE INDEX "Calving_userId_registerDate_idx" ON "Calving"("userId", "registerDate");
CREATE INDEX "PregnancyCheck_userId_date_idx" ON "PregnancyCheck"("userId", "date");
CREATE INDEX "PregnancyCheck_breedingId_date_idx" ON "PregnancyCheck"("breedingId", "date");
CREATE UNIQUE INDEX "PregnancyLoss_activityId_key" ON "PregnancyLoss"("activityId");
CREATE INDEX "PregnancyLoss_userId_registerDate_idx" ON "PregnancyLoss"("userId", "registerDate");
CREATE INDEX "PregnancyLoss_breedingId_idx" ON "PregnancyLoss"("breedingId");
CREATE INDEX "Animal_calvingId_idx" ON "Animal"("calvingId");

ALTER TABLE "Animal" ADD CONSTRAINT "Animal_calvingId_fkey" FOREIGN KEY ("calvingId") REFERENCES "Calving"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Calving" ADD CONSTRAINT "Calving_id_fkey" FOREIGN KEY ("id") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Calving" ADD CONSTRAINT "Calving_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Calving" ADD CONSTRAINT "Calving_breedingId_fkey" FOREIGN KEY ("breedingId") REFERENCES "Breeding"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PregnancyCheck" ADD CONSTRAINT "PregnancyCheck_id_fkey" FOREIGN KEY ("id") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PregnancyCheck" ADD CONSTRAINT "PregnancyCheck_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PregnancyCheck" ADD CONSTRAINT "PregnancyCheck_breedingId_fkey" FOREIGN KEY ("breedingId") REFERENCES "Breeding"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PregnancyLoss" ADD CONSTRAINT "PregnancyLoss_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PregnancyLoss" ADD CONSTRAINT "PregnancyLoss_breedingId_fkey" FOREIGN KEY ("breedingId") REFERENCES "Breeding"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PregnancyLoss" ADD CONSTRAINT "PregnancyLoss_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
