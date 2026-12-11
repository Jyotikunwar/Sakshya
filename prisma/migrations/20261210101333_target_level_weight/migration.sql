-- CreateEnum
CREATE TYPE "TargetLevel" AS ENUM ('OUTPUT', 'OUTCOME');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "mainTargetId" TEXT;

-- AlterTable
ALTER TABLE "Target" ADD COLUMN     "level" "TargetLevel" NOT NULL DEFAULT 'OUTPUT',
ADD COLUMN     "weight" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "TargetUpdate" ADD COLUMN     "evidenceName" TEXT;

-- CreateTable
CREATE TABLE "TargetEvidence" (
    "id" TEXT NOT NULL,
    "targetUpdateId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "caption" TEXT,
    "fileUrl" TEXT NOT NULL,
    "location" TEXT,
    "takenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TargetEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TargetEvidence_targetUpdateId_idx" ON "TargetEvidence"("targetUpdateId");

-- AddForeignKey
ALTER TABLE "TargetEvidence" ADD CONSTRAINT "TargetEvidence_targetUpdateId_fkey" FOREIGN KEY ("targetUpdateId") REFERENCES "TargetUpdate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
