CREATE TABLE "FarmSettings" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "farmName" TEXT NOT NULL DEFAULT '',
    "defaultLocale" TEXT NOT NULL DEFAULT 'es-419',
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "FarmSettings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FarmSettings_locale_check" CHECK ("defaultLocale" IN ('es-419', 'en'))
);
CREATE UNIQUE INDEX "FarmSettings_ownerId_key" ON "FarmSettings"("ownerId");
ALTER TABLE "FarmSettings" ADD CONSTRAINT "FarmSettings_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve the owner's onboarding selection as mandatory vaccines in the existing catalog.
UPDATE "Vaccine" AS v SET "obligatory" = true
FROM "User" AS u
WHERE v."userId" = u.id AND u.role = 'OWNER'
  AND v.type = ANY(u."appliedVaccines"::text[]);
