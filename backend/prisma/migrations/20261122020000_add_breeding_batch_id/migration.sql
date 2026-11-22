-- Group multi-female breeding services created in the same registration.
ALTER TABLE "Breeding" ADD COLUMN "batchId" UUID;
CREATE INDEX "Breeding_batchId_idx" ON "Breeding"("batchId");
