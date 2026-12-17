-- CreateTable
CREATE TABLE "DonorThread" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "donorUserId" TEXT NOT NULL,
    "projectId" TEXT,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DonorThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonorMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "senderRole" "UserRole" NOT NULL,
    "projectId" TEXT,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DonorMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DonorThread_organizationId_lastMessageAt_idx" ON "DonorThread"("organizationId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "DonorThread_donorUserId_lastMessageAt_idx" ON "DonorThread"("donorUserId", "lastMessageAt");

-- CreateIndex
CREATE UNIQUE INDEX "DonorThread_organizationId_donorUserId_key" ON "DonorThread"("organizationId", "donorUserId");

-- CreateIndex
CREATE INDEX "DonorMessage_threadId_createdAt_idx" ON "DonorMessage"("threadId", "createdAt");

-- CreateIndex
CREATE INDEX "DonorMessage_senderId_idx" ON "DonorMessage"("senderId");

-- AddForeignKey
ALTER TABLE "DonorThread" ADD CONSTRAINT "DonorThread_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorThread" ADD CONSTRAINT "DonorThread_donorUserId_fkey" FOREIGN KEY ("donorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorThread" ADD CONSTRAINT "DonorThread_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorMessage" ADD CONSTRAINT "DonorMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "DonorThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorMessage" ADD CONSTRAINT "DonorMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorMessage" ADD CONSTRAINT "DonorMessage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
