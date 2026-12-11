-- AlterTable
ALTER TABLE "FundingRecord" ADD COLUMN     "paymentProofUrl" TEXT,
ADD COLUMN     "replacesId" TEXT;

-- CreateIndex
CREATE INDEX "FundingRecord_donorId_status_idx" ON "FundingRecord"("donorId", "status");

-- CreateIndex
CREATE INDEX "FundingRecord_replacesId_idx" ON "FundingRecord"("replacesId");

-- AddForeignKey
ALTER TABLE "FundingRecord" ADD CONSTRAINT "FundingRecord_replacesId_fkey" FOREIGN KEY ("replacesId") REFERENCES "FundingRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;
