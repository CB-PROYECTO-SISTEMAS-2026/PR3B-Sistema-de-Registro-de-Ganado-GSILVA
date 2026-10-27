-- Wipe activity + clinical records (accepted data loss), then drop GENERAL from ActivityCategory.

TRUNCATE TABLE
  "VaccinationDetail",
  "WeightingDetail",
  "PregnancyLoss",
  "PregnancyCheck",
  "Calving",
  "Vaccination",
  "Weighting",
  "Breeding",
  "ActivityCorral",
  "Activity"
RESTART IDENTITY CASCADE;

CREATE TYPE "ActivityCategory_new" AS ENUM (
  'WEIGHING',
  'PREGNANCY_CHECK',
  'VACCINATION',
  'CALVING',
  'INSEMINATION'
);

ALTER TABLE "Activity"
  ALTER COLUMN "category" DROP DEFAULT;

ALTER TABLE "Activity"
  ALTER COLUMN "category" TYPE "ActivityCategory_new"
  USING ("category"::text::"ActivityCategory_new");

DROP TYPE "ActivityCategory";

ALTER TYPE "ActivityCategory_new" RENAME TO "ActivityCategory";
