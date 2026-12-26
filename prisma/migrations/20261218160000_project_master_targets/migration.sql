-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "projectSequence" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Target" ADD COLUMN     "isMaster" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Target_projectId_isMaster_idx" ON "Target"("projectId", "isMaster");

-- Backfill existing organization project sequence counters safely without modifying project/target data
UPDATE "Organization" o
SET "projectSequence" = GREATEST(
  COALESCE(
    (
      SELECT MAX(
        CASE
          WHEN p."code" ~ '^PRJ-[0-9]+$' THEN SUBSTRING(p."code" FROM 5)::INTEGER
          ELSE 0
        END
      )
      FROM "Project" p
      WHERE p."organizationId" = o."id"
    ),
    0
  ),
  (
    SELECT COUNT(*)::INTEGER
    FROM "Project" p
    WHERE p."organizationId" = o."id"
  )
);
