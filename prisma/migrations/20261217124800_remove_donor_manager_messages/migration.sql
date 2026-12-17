-- DropForeignKey
ALTER TABLE "DonorMessage" DROP CONSTRAINT IF EXISTS "DonorMessage_projectId_fkey";

-- DropForeignKey
ALTER TABLE "DonorMessage" DROP CONSTRAINT IF EXISTS "DonorMessage_senderId_fkey";

-- DropForeignKey
ALTER TABLE "DonorMessage" DROP CONSTRAINT IF EXISTS "DonorMessage_threadId_fkey";

-- DropForeignKey
ALTER TABLE "DonorThread" DROP CONSTRAINT IF EXISTS "DonorThread_donorUserId_fkey";

-- DropForeignKey
ALTER TABLE "DonorThread" DROP CONSTRAINT IF EXISTS "DonorThread_organizationId_fkey";

-- DropForeignKey
ALTER TABLE "DonorThread" DROP CONSTRAINT IF EXISTS "DonorThread_projectId_fkey";

-- DropTable
DROP TABLE IF EXISTS "DonorMessage";

-- DropTable
DROP TABLE IF EXISTS "DonorThread";
