-- Release 4 subscriptions, Phase 2: the additive schema change (design/SUBSCRIPTION-PLAN.md, sections 8.2 and 8.3).
-- Generated with: prisma migrate diff --from-schema-datamodel <schema at 7ef09817> --to-schema-datamodel prisma/schema.prisma --script
-- Only ADD COLUMN (nullable or with a default), CREATE TABLE, CREATE INDEX and ADD CONSTRAINT: no data is changed or lost.
-- The production build's prisma db push (no --accept-data-loss) makes the same change; this file is for the dev branch and review.

-- AlterTable
ALTER TABLE "Parent" ADD COLUMN     "billingState" TEXT;

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "planPausedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "UsageLog" ADD COLUMN     "coachLooks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "helpUses" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "listenTurns" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "voiceChars" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "FamilySubscription" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "planKey" TEXT NOT NULL,
    "planVersion" INTEGER NOT NULL DEFAULT 1,
    "billingPeriod" TEXT NOT NULL DEFAULT 'monthly',
    "extraChildren" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "trialEndsAt" TIMESTAMP(3),
    "currentPeriodStart" TIMESTAMP(3),
    "currentPeriodEnd" TIMESTAMP(3),
    "graceEndsAt" TIMESTAMP(3),
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "pendingPlanKey" TEXT,
    "provider" TEXT NOT NULL DEFAULT 'none',
    "providerCustomerId" TEXT,
    "providerSubscriptionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FamilySubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "parentId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "planKey" TEXT NOT NULL,
    "amountPaise" INTEGER NOT NULL,
    "taxPaise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "refundedPaise" INTEGER NOT NULL DEFAULT 0,
    "provider" TEXT NOT NULL,
    "providerPaymentId" TEXT,
    "providerOrderId" TEXT,
    "invoiceNumber" TEXT,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentEvent" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "result" TEXT,

    CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrialGrant" (
    "emailHash" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrialGrant_pkey" PRIMARY KEY ("emailHash")
);

-- CreateIndex
CREATE UNIQUE INDEX "FamilySubscription_parentId_key" ON "FamilySubscription"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "FamilySubscription_providerSubscriptionId_key" ON "FamilySubscription"("providerSubscriptionId");

-- CreateIndex
CREATE INDEX "FamilySubscription_status_currentPeriodEnd_idx" ON "FamilySubscription"("status", "currentPeriodEnd");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_providerPaymentId_key" ON "Payment"("providerPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_invoiceNumber_key" ON "Payment"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Payment_parentId_createdAt_idx" ON "Payment"("parentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentEvent_provider_eventId_key" ON "PaymentEvent"("provider", "eventId");

-- AddForeignKey
ALTER TABLE "FamilySubscription" ADD CONSTRAINT "FamilySubscription_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Parent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

