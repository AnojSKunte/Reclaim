-- AlterTable
ALTER TABLE "SaveEvent" ADD COLUMN "offerAccepted" TEXT;
ALTER TABLE "SaveEvent" ADD COLUMN "winbackSentAt" DATETIME;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ShopSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "offerPause" BOOLEAN NOT NULL DEFAULT true,
    "offerSwap" BOOLEAN NOT NULL DEFAULT true,
    "offerDiscount" BOOLEAN NOT NULL DEFAULT true,
    "offerSkip" BOOLEAN NOT NULL DEFAULT true,
    "offerFrequency" BOOLEAN NOT NULL DEFAULT true,
    "discountPercent" INTEGER NOT NULL DEFAULT 20,
    "pauseMaxCycles" INTEGER NOT NULL DEFAULT 1,
    "frequencyTargetDays" INTEGER NOT NULL DEFAULT 60,
    "swapVariantId" TEXT,
    "swapSellingPlanId" TEXT,
    "winbackEnabled" BOOLEAN NOT NULL DEFAULT true,
    "winbackPercent" INTEGER NOT NULL DEFAULT 15,
    "brandColor" TEXT NOT NULL DEFAULT '#127A45',
    "saveHeadline" TEXT NOT NULL DEFAULT 'Before you go',
    "retryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "retrySchedule" TEXT NOT NULL DEFAULT '1,3,5,7',
    "dunningEmail" BOOLEAN NOT NULL DEFAULT true,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_ShopSettings" ("createdAt", "currency", "discountPercent", "dunningEmail", "id", "offerDiscount", "offerPause", "offerSwap", "pauseMaxCycles", "retryEnabled", "retrySchedule", "shop", "swapSellingPlanId", "swapVariantId", "updatedAt") SELECT "createdAt", "currency", "discountPercent", "dunningEmail", "id", "offerDiscount", "offerPause", "offerSwap", "pauseMaxCycles", "retryEnabled", "retrySchedule", "shop", "swapSellingPlanId", "swapVariantId", "updatedAt" FROM "ShopSettings";
DROP TABLE "ShopSettings";
ALTER TABLE "new_ShopSettings" RENAME TO "ShopSettings";
CREATE UNIQUE INDEX "ShopSettings_shop_key" ON "ShopSettings"("shop");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
