-- CreateTable
CREATE TABLE IF NOT EXISTS "OpeningBalanceAudit" (
    "id" TEXT NOT NULL,
    "gpId" TEXT NOT NULL,
    "previousBalancePaise" INTEGER NOT NULL,
    "newBalancePaise" INTEGER NOT NULL,
    "reason" TEXT,
    "changedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OpeningBalanceAudit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "OpeningBalanceAudit_gpId_idx" ON "OpeningBalanceAudit"("gpId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "OpeningBalanceAudit_changedById_idx" ON "OpeningBalanceAudit"("changedById");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'OpeningBalanceAudit_gpId_fkey'
    ) THEN
        ALTER TABLE "OpeningBalanceAudit" ADD CONSTRAINT "OpeningBalanceAudit_gpId_fkey" FOREIGN KEY ("gpId") REFERENCES "GramPanchayat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'OpeningBalanceAudit_changedById_fkey'
    ) THEN
        ALTER TABLE "OpeningBalanceAudit" ADD CONSTRAINT "OpeningBalanceAudit_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    END IF;
END $$;
