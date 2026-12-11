-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "assignedToId" TEXT,
ADD COLUMN     "linkedTargetId" TEXT;

-- AlterTable
ALTER TABLE "ActivityUpdate" ADD COLUMN     "targetIncrement" DECIMAL(14,2);

-- AlterTable
ALTER TABLE "Evidence" ADD COLUMN     "location" TEXT;

-- CreateIndex
CREATE INDEX "Activity_assignedToId_idx" ON "Activity"("assignedToId");

-- CreateIndex
CREATE INDEX "Activity_linkedTargetId_idx" ON "Activity"("linkedTargetId");

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_linkedTargetId_fkey" FOREIGN KEY ("linkedTargetId") REFERENCES "Target"("id") ON DELETE SET NULL ON UPDATE CASCADE;
