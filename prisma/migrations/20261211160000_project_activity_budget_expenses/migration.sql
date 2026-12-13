-- Add WITHDRAWN to ExpenseStatus enum
ALTER TYPE "ExpenseStatus" ADD VALUE IF NOT EXISTS 'WITHDRAWN';

-- Add allocatedBudget to Project and Activity
ALTER TABLE "Project"
  ADD COLUMN IF NOT EXISTS "allocatedBudget" DECIMAL(14,2) NOT NULL DEFAULT 0;

ALTER TABLE "Activity"
  ADD COLUMN IF NOT EXISTS "allocatedBudget" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- Add Finance expense workflow fields (notes, sharedCategory, resubmittedFromCode, reversalOfCode)
ALTER TABLE "Expense"
  ADD COLUMN IF NOT EXISTS "notes" TEXT,
  ADD COLUMN IF NOT EXISTS "sharedCategory" TEXT,
  ADD COLUMN IF NOT EXISTS "resubmittedFromCode" TEXT,
  ADD COLUMN IF NOT EXISTS "reversalOfCode" TEXT;
