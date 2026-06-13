-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" DATETIME,
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false
);

-- CreateTable
CREATE TABLE "ShopSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "offerPause" BOOLEAN NOT NULL DEFAULT true,
    "offerSwap" BOOLEAN NOT NULL DEFAULT true,
    "offerDiscount" BOOLEAN NOT NULL DEFAULT true,
    "discountPercent" INTEGER NOT NULL DEFAULT 20,
    "pauseMaxCycles" INTEGER NOT NULL DEFAULT 1,
    "retryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "retrySchedule" TEXT NOT NULL DEFAULT '1,3,5,7',
    "dunningEmail" BOOLEAN NOT NULL DEFAULT true,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SaveEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "subscriptionContract" TEXT NOT NULL,
    "customerId" TEXT,
    "monthlyValue" REAL NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "offerShown" TEXT,
    "cancelReason" TEXT,
    "outcome" TEXT NOT NULL DEFAULT 'shown',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "RetryAttempt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "subscriptionContract" TEXT NOT NULL,
    "billingAttemptId" TEXT,
    "customerId" TEXT,
    "amount" REAL NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" TEXT NOT NULL DEFAULT 'recovering',
    "attemptsMade" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 4,
    "nextRetryAt" DATETIME,
    "lastError" TEXT,
    "emailSentAt" DATETIME,
    "recoveredAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopSettings_shop_key" ON "ShopSettings"("shop");

-- CreateIndex
CREATE INDEX "SaveEvent_shop_createdAt_idx" ON "SaveEvent"("shop", "createdAt");

-- CreateIndex
CREATE INDEX "SaveEvent_shop_outcome_idx" ON "SaveEvent"("shop", "outcome");

-- CreateIndex
CREATE INDEX "RetryAttempt_shop_status_idx" ON "RetryAttempt"("shop", "status");

-- CreateIndex
CREATE INDEX "RetryAttempt_nextRetryAt_idx" ON "RetryAttempt"("nextRetryAt");
