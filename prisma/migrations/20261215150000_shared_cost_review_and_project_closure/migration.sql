-- CreateEnum
CREATE TYPE "ClosureSettlementMethod" AS ENUM ('RETURN_TO_DONOR', 'CARRY_FORWARD', 'REALLOCATE_WITH_APPROVAL', 'NO_BALANCE');

-- CreateEnum
CREATE TYPE "ClosureStatus" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "SharedCost"
ADD COLUMN "reviewedById" TEXT,
ADD COLUMN "groupCode" TEXT,
ADD COLUMN "category" TEXT NOT NULL DEFAULT 'General',
ADD COLUMN "allocationMethod" TEXT NOT NULL DEFAULT 'MANUAL',
ADD COLUMN "reviewNote" TEXT,
ADD COLUMN "reviewedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ProjectClosure" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "initiatedById" TEXT NOT NULL,
    "approvedById" TEXT,
    "confirmedFunding" DECIMAL(14,2) NOT NULL,
    "approvedSpending" DECIMAL(14,2) NOT NULL,
    "remainingBalance" DECIMAL(14,2) NOT NULL,
    "pendingExpensesCount" INTEGER NOT NULL DEFAULT 0,
    "settlementMethod" "ClosureSettlementMethod" NOT NULL,
    "agreementRef" TEXT,
    "decisionNotes" TEXT NOT NULL,
    "status" "ClosureStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "reviewNote" TEXT,
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectClosure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SharedCost_groupCode_idx" ON "SharedCost"("groupCode");

-- CreateIndex
CREATE INDEX "SharedCost_status_idx" ON "SharedCost"("status");

-- CreateIndex
CREATE INDEX "ProjectClosure_projectId_idx" ON "ProjectClosure"("projectId");

-- CreateIndex
CREATE INDEX "ProjectClosure_status_idx" ON "ProjectClosure"("status");

-- AddForeignKey
ALTER TABLE "SharedCost" ADD CONSTRAINT "SharedCost_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectClosure" ADD CONSTRAINT "ProjectClosure_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectClosure" ADD CONSTRAINT "ProjectClosure_initiatedById_fkey" FOREIGN KEY ("initiatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectClosure" ADD CONSTRAINT "ProjectClosure_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
