import prisma from "../db.server";
import { getSettings } from "./settings.server";
import { sendPaymentUpdateEmail } from "../lib/email.server";

// Called from the billing-failure webhook. Opens (or advances) a recovery and
// schedules the next retry based on the merchant's configured cadence.
export async function openRecovery({
  shop,
  subscriptionContract,
  billingAttemptId,
  customerId,
  amount,
  currency,
  errorCode,
  admin,
}) {
  const settings = await getSettings(shop);
  if (!settings.retryEnabled) return null;

  const schedule = settings.retrySchedule
    .split(",")
    .map((d) => parseInt(d.trim(), 10))
    .filter((n) => !Number.isNaN(n));

  const existing = await prisma.retryAttempt.findFirst({
    where: { shop, subscriptionContract, status: "recovering" },
  });

  const attemptsMade = existing ? existing.attemptsMade : 0;
  const nextOffsetDays = schedule[Math.min(attemptsMade, schedule.length - 1)] ?? 3;
  const nextRetryAt = new Date(Date.now() + nextOffsetDays * 86400000);

  const record = existing
    ? await prisma.retryAttempt.update({
        where: { id: existing.id },
        data: {
          attemptsMade: attemptsMade + 1,
          nextRetryAt,
          lastError: errorCode ?? null,
          maxAttempts: schedule.length,
        },
      })
    : await prisma.retryAttempt.create({
        data: {
          shop,
          subscriptionContract,
          billingAttemptId: billingAttemptId ?? null,
          customerId: customerId ?? null,
          amount: amount ?? 0,
          currency: currency ?? settings.currency,
          status: "recovering",
          attemptsMade: 1,
          maxAttempts: schedule.length,
          nextRetryAt,
          lastError: errorCode ?? null,
        },
      });

  // Nudge the customer to fix their card. This is what actually recovers most
  // failed payments — a smart retry only helps if the card is good again.
  if (settings.dunningEmail && admin) {
    try {
      await sendPaymentUpdateEmail({ shop, admin, customerId, amount, currency });
      await prisma.retryAttempt.update({
        where: { id: record.id },
        data: { emailSentAt: new Date() },
      });
    } catch (err) {
      console.error("[reclaim] dunning email failed:", err?.message);
    }
  }

  return record;
}

// Re-attempt a charge on a subscription contract via the Admin GraphQL API.
// Run this from a scheduled job (see README → "Running retries").
export async function retryCharge({ admin, subscriptionContractId }) {
  const mutation = `#graphql
    mutation reclaimRetry($id: ID!) {
      subscriptionBillingAttemptCreate(subscriptionContractId: $id, subscriptionBillingAttemptInput: {}) {
        subscriptionBillingAttempt { id ready errorCode }
        userErrors { field message }
      }
    }`;
  const res = await admin.graphql(mutation, {
    variables: { id: subscriptionContractId },
  });
  return res.json();
}

// Mark a recovery as recovered when a later billing attempt succeeds.
export async function markRecovered({ shop, subscriptionContract }) {
  const open = await prisma.retryAttempt.findFirst({
    where: { shop, subscriptionContract, status: "recovering" },
  });
  if (!open) return null;
  return prisma.retryAttempt.update({
    where: { id: open.id },
    data: { status: "recovered", recoveredAt: new Date(), nextRetryAt: null },
  });
}

// Find recoveries whose retry time has arrived (used by the cron job).
export async function dueRetries(limit = 50) {
  return prisma.retryAttempt.findMany({
    where: { status: "recovering", nextRetryAt: { lte: new Date() } },
    take: limit,
  });
}
