ALTER TYPE "ActivityCategory" ADD VALUE IF NOT EXISTS 'INSEMINATION';

CREATE TABLE "Vaccine" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "lot" TEXT,
    "description" TEXT,
    "type" TEXT,
    "isForMale" BOOLEAN NOT NULL DEFAULT true,
    "isForFemale" BOOLEAN NOT NULL DEFAULT true,
    "obligatory" BOOLEAN NOT NULL DEFAULT false,
    "minAge" INTEGER,
    "maxAge" INTEGER,
    "frequency" INTEGER,
    "dose" TEXT,
    "administrationRoute" TEXT,
    "status" "Status" NOT NULL DEFAULT 'ACTIVE',
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    CONSTRAINT "Vaccine_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Vaccination" (
    "id" UUID NOT NULL,
    "observation" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "status" "ActivityStatus" NOT NULL DEFAULT 'COMPLETED',
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    "animalId" UUID NOT NULL,
    CONSTRAINT "Vaccination_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "VaccinationDetail" (
    "vaccinationId" UUID NOT NULL,
    "vaccineId" UUID NOT NULL,
    "doseAmount" DOUBLE PRECISION,
    CONSTRAINT "VaccinationDetail_pkey" PRIMARY KEY ("vaccinationId", "vaccineId")
);

CREATE TABLE "Weighting" (
    "id" UUID NOT NULL,
    "observation" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "status" "ActivityStatus" NOT NULL DEFAULT 'COMPLETED',
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    CONSTRAINT "Weighting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WeightingDetail" (
    "id" UUID NOT NULL,
    "weightingId" UUID NOT NULL,
    "animalId" UUID NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(3),
    "observation" TEXT,
    CONSTRAINT "WeightingDetail_pkey" PRIMARY KEY ("id")
);

CREATE TYPE "BreedingType" AS ENUM ('ARTIFICIAL_INSEMINATION');

CREATE TABLE "Breeding" (
    "id" UUID NOT NULL,
    "type" "BreedingType" NOT NULL DEFAULT 'ARTIFICIAL_INSEMINATION',
    "date" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3),
    "status" "ActivityStatus" NOT NULL DEFAULT 'COMPLETED',
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    "fatherId" UUID,
    "motherId" UUID NOT NULL,
    CONSTRAINT "Breeding_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Vaccine_userId_name_key" ON "Vaccine"("userId", "name");
CREATE INDEX "Vaccine_userId_status_idx" ON "Vaccine"("userId", "status");
CREATE INDEX "Vaccination_userId_date_idx" ON "Vaccination"("userId", "date");
CREATE INDEX "Vaccination_animalId_date_idx" ON "Vaccination"("animalId", "date");
CREATE INDEX "VaccinationDetail_vaccineId_idx" ON "VaccinationDetail"("vaccineId");
CREATE INDEX "Weighting_userId_date_idx" ON "Weighting"("userId", "date");
CREATE UNIQUE INDEX "WeightingDetail_weightingId_animalId_key" ON "WeightingDetail"("weightingId", "animalId");
CREATE INDEX "WeightingDetail_animalId_idx" ON "WeightingDetail"("animalId");
CREATE INDEX "Breeding_userId_date_idx" ON "Breeding"("userId", "date");
CREATE INDEX "Breeding_motherId_date_idx" ON "Breeding"("motherId", "date");
CREATE INDEX "Breeding_fatherId_idx" ON "Breeding"("fatherId");

ALTER TABLE "Vaccine" ADD CONSTRAINT "Vaccine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Vaccination" ADD CONSTRAINT "Vaccination_id_fkey" FOREIGN KEY ("id") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Vaccination" ADD CONSTRAINT "Vaccination_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "Animal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Vaccination" ADD CONSTRAINT "Vaccination_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaccinationDetail" ADD CONSTRAINT "VaccinationDetail_vaccinationId_fkey" FOREIGN KEY ("vaccinationId") REFERENCES "Vaccination"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VaccinationDetail" ADD CONSTRAINT "VaccinationDetail_vaccineId_fkey" FOREIGN KEY ("vaccineId") REFERENCES "Vaccine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Weighting" ADD CONSTRAINT "Weighting_id_fkey" FOREIGN KEY ("id") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Weighting" ADD CONSTRAINT "Weighting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WeightingDetail" ADD CONSTRAINT "WeightingDetail_weightingId_fkey" FOREIGN KEY ("weightingId") REFERENCES "Weighting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WeightingDetail" ADD CONSTRAINT "WeightingDetail_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "Animal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Breeding" ADD CONSTRAINT "Breeding_id_fkey" FOREIGN KEY ("id") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Breeding" ADD CONSTRAINT "Breeding_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Breeding" ADD CONSTRAINT "Breeding_fatherId_fkey" FOREIGN KEY ("fatherId") REFERENCES "Animal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Breeding" ADD CONSTRAINT "Breeding_motherId_fkey" FOREIGN KEY ("motherId") REFERENCES "Animal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
