-- CreateTable
CREATE TABLE "Transfer" (
    "id" UUID NOT NULL,
    "observation" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "Status" NOT NULL DEFAULT 'ACTIVE',
    "registerDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updateDate" TIMESTAMP(3) NOT NULL,
    "userId" UUID NOT NULL,
    "corralToId" UUID,

    CONSTRAINT "Transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransferDetail" (
    "id" UUID NOT NULL,
    "transferId" UUID NOT NULL,
    "animalId" UUID NOT NULL,
    "corralFromId" UUID,

    CONSTRAINT "TransferDetail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Transfer_userId_date_idx" ON "Transfer"("userId", "date");

-- CreateIndex
CREATE INDEX "Transfer_corralToId_idx" ON "Transfer"("corralToId");

-- CreateIndex
CREATE INDEX "TransferDetail_animalId_idx" ON "TransferDetail"("animalId");

-- CreateIndex
CREATE UNIQUE INDEX "TransferDetail_transferId_animalId_key" ON "TransferDetail"("transferId", "animalId");

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_corralToId_fkey" FOREIGN KEY ("corralToId") REFERENCES "Corral"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferDetail" ADD CONSTRAINT "TransferDetail_transferId_fkey" FOREIGN KEY ("transferId") REFERENCES "Transfer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferDetail" ADD CONSTRAINT "TransferDetail_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "Animal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransferDetail" ADD CONSTRAINT "TransferDetail_corralFromId_fkey" FOREIGN KEY ("corralFromId") REFERENCES "Corral"("id") ON DELETE SET NULL ON UPDATE CASCADE;
