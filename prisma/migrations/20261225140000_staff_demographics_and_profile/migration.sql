-- AlterTable
ALTER TABLE "User"
ADD COLUMN IF NOT EXISTS "department" TEXT,
ADD COLUMN IF NOT EXISTS "bio" TEXT;

-- AlterTable
ALTER TABLE "ActivityUpdate"
ADD COLUMN IF NOT EXISTS "otherGenderCount" INTEGER;
