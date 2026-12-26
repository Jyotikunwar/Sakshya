-- Add reimbursement paid tracking to Expense
ALTER TABLE "Expense"
  ADD COLUMN IF NOT EXISTS "isReimbursementPaid" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "reimbursementPaidAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reimbursementPaidById" TEXT;

-- Add supporting bill and resubmission link to SharedCost
ALTER TABLE "SharedCost"
  ADD COLUMN IF NOT EXISTS "billUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "resubmittedFromCode" TEXT;

-- Add missing finance notification preference flags to UserSettings
ALTER TABLE "UserSettings"
  ADD COLUMN IF NOT EXISTS "emailSharedCostUpdates" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "emailOverspendingAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "emailReportReminders" BOOLEAN NOT NULL DEFAULT true;
