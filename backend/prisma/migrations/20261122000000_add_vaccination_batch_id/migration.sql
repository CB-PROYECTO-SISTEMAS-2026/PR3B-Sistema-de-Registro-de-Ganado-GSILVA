-- Group multi-animal vaccinations created in the same registration.
ALTER TABLE "Vaccination" ADD COLUMN "batchId" UUID;
CREATE INDEX "Vaccination_batchId_idx" ON "Vaccination"("batchId");
