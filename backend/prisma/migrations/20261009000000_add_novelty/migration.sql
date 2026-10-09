-- CreateEnum "NoveltyType"
CREATE TYPE "NoveltyType" AS ENUM ('PATRULLAJE', 'INTRUSION', 'INCIDENTE', 'MANTENIMIENTO', 'OTRO');

-- CreateTable "Novelty"
CREATE TABLE "Novelty" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "NoveltyType" NOT NULL,
    "location" TEXT,
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,

    CONSTRAINT "Novelty_pkey" PRIMARY KEY ("id")
);

-- CreateIndex "Novelty_ownerId_registerDate_idx"
CREATE INDEX "Novelty_ownerId_registerDate_idx" ON "Novelty"("ownerId", "registerDate");

-- CreateIndex "Novelty_userId_registerDate_idx"
CREATE INDEX "Novelty_userId_registerDate_idx" ON "Novelty"("userId", "registerDate");

-- AddForeignKey
ALTER TABLE "Novelty" ADD CONSTRAINT "Novelty_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Novelty" ADD CONSTRAINT "Novelty_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
