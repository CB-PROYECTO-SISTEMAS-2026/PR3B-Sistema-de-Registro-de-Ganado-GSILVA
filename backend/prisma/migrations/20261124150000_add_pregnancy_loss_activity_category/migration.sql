-- Add PREGNANCY_LOSS and reclassify existing loss activities.

CREATE TYPE "ActivityCategory_new" AS ENUM (
  'WEIGHING',
  'PREGNANCY_CHECK',
  'VACCINATION',
  'CALVING',
  'INSEMINATION',
  'PREGNANCY_LOSS'
);

ALTER TABLE "Activity"
  ALTER COLUMN "category" DROP DEFAULT;

ALTER TABLE "Activity"
  ALTER COLUMN "category" TYPE "ActivityCategory_new"
  USING ("category"::text::"ActivityCategory_new");

DROP TYPE "ActivityCategory";

ALTER TYPE "ActivityCategory_new" RENAME TO "ActivityCategory";

UPDATE "Activity" AS a
SET "category" = 'PREGNANCY_LOSS'
FROM "PregnancyLoss" AS pl
WHERE pl."activityId" = a.id
  AND a."category" = 'PREGNANCY_CHECK';
