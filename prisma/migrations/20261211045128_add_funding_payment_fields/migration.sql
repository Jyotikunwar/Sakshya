-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('BANK_TRANSFER', 'CHEQUE_DEPOSIT', 'DIGITAL_WALLET', 'DIRECT_CASH');

-- AlterTable
ALTER TABLE "FundingRecord" ADD COLUMN     "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
ADD COLUMN     "paymentProofName" TEXT,
ADD COLUMN     "paymentReference" TEXT;
