-- AlterTable
ALTER TABLE "Evidence" ADD COLUMN     "targetId" TEXT,
ADD COLUMN     "targetUpdateId" TEXT,
ALTER COLUMN "activityId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Target" ADD COLUMN     "activityId" TEXT;

-- AlterTable
ALTER TABLE "TargetEvidence" ADD COLUMN     "fileType" "EvidenceType" NOT NULL DEFAULT 'PHOTO';

-- AlterTable
ALTER TABLE "TargetUpdate" ADD COLUMN     "activityId" TEXT,
ADD COLUMN     "activityUpdateId" TEXT;

-- CreateTable
CREATE TABLE "ActivityAssignment" (
    "id" TEXT NOT NULL,
    "activityId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ActivityAssignment_activityId_idx" ON "ActivityAssignment"("activityId");

-- CreateIndex
CREATE INDEX "ActivityAssignment_userId_idx" ON "ActivityAssignment"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityAssignment_activityId_userId_key" ON "ActivityAssignment"("activityId", "userId");

-- CreateIndex
CREATE INDEX "Evidence_targetId_idx" ON "Evidence"("targetId");

-- CreateIndex
CREATE INDEX "Evidence_targetUpdateId_idx" ON "Evidence"("targetUpdateId");

-- CreateIndex
CREATE INDEX "Target_activityId_idx" ON "Target"("activityId");

-- CreateIndex
CREATE UNIQUE INDEX "TargetUpdate_activityUpdateId_key" ON "TargetUpdate"("activityUpdateId");

-- CreateIndex
CREATE INDEX "TargetUpdate_activityId_idx" ON "TargetUpdate"("activityId");

-- AddForeignKey
ALTER TABLE "ActivityAssignment" ADD CONSTRAINT "ActivityAssignment_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityAssignment" ADD CONSTRAINT "ActivityAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Target" ADD CONSTRAINT "Target_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TargetUpdate" ADD CONSTRAINT "TargetUpdate_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TargetUpdate" ADD CONSTRAINT "TargetUpdate_activityUpdateId_fkey" FOREIGN KEY ("activityUpdateId") REFERENCES "ActivityUpdate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "Target"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Evidence" ADD CONSTRAINT "Evidence_targetUpdateId_fkey" FOREIGN KEY ("targetUpdateId") REFERENCES "TargetUpdate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill existing single-staff assignments into ActivityAssignment
INSERT INTO "ActivityAssignment" ("id", "activityId", "userId", "assignedAt")
SELECT CONCAT('backfill_', "id"), "id", "assignedToId", CURRENT_TIMESTAMP
FROM "Activity"
WHERE "assignedToId" IS NOT NULL
ON CONFLICT ("activityId", "userId") DO NOTHING;
