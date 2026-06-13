import prisma from "../db.server";

// Record that we showed a save offer to a cancelling subscriber.
export async function recordOfferShown({
  shop,
  subscriptionContract,
  customerId,
  monthlyValue,
  currency,
  offerShown,
  cancelReason,
}) {
  return prisma.saveEvent.create({
    data: {
      shop,
      subscriptionContract,
      customerId: customerId ?? null,
      monthlyValue: monthlyValue ?? 0,
      currency: currency ?? "USD",
      offerShown: offerShown ?? null,
      cancelReason: cancelReason ?? null,
      outcome: "shown",
    },
  });
}

// Mark the most recent shown offer for this contract as saved or lost, and record
// which offer actually saved them (powers save-rate-by-offer in insights).
export async function resolveSave({ shop, subscriptionContract, outcome, offerAccepted }) {
  const latest = await prisma.saveEvent.findFirst({
    where: { shop, subscriptionContract, outcome: "shown" },
    orderBy: { createdAt: "desc" },
  });
  if (!latest) return null;
  return prisma.saveEvent.update({
    where: { id: latest.id },
    data: {
      outcome: outcome === "saved" ? "saved" : "lost",
      offerAccepted: outcome === "saved" ? offerAccepted ?? null : null,
    },
  });
}

// Mark that a win-back email was sent for this contract's most recent event.
// Returns true only if it hadn't been sent yet (so callers send exactly once).
export async function recordWinbackSent({ shop, subscriptionContract }) {
  const latest = await prisma.saveEvent.findFirst({
    where: { shop, subscriptionContract },
    orderBy: { createdAt: "desc" },
  });
  if (!latest || latest.winbackSentAt) return false;
  await prisma.saveEvent.update({
    where: { id: latest.id },
    data: { winbackSentAt: new Date() },
  });
  return true;
}

// Save rate broken down by offer type (which saves actually work).
export async function getOfferPerformance(shop) {
  const events = await prisma.saveEvent.findMany({
    where: { shop, outcome: { in: ["saved", "lost"] } },
  });
  const map = {};
  for (const e of events) {
    // Attribute by the offer surfaced first; accepted offer when saved.
    const key = (e.outcome === "saved" ? e.offerAccepted : e.offerShown) || "other";
    if (!map[key]) map[key] = { offer: key, saved: 0, total: 0, value: 0 };
    map[key].total += 1;
    if (e.outcome === "saved") {
      map[key].saved += 1;
      map[key].value += e.monthlyValue || 0;
    }
  }
  return Object.values(map)
    .map((m) => ({ ...m, saveRate: m.total ? Math.round((m.saved / m.total) * 100) : 0 }))
    .sort((a, b) => b.saved - a.saved);
}

function monthStart() {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

// Headline numbers for the dashboard, scoped to the current billing month.
export async function getRecoveryMetrics(shop) {
  const startOfMonth = monthStart();

  const [saved, lostCount, recoveredPayments, interceptedThisMonth] = await Promise.all([
    prisma.saveEvent.findMany({
      where: { shop, outcome: "saved", createdAt: { gte: startOfMonth } },
    }),
    prisma.saveEvent.count({
      where: { shop, outcome: "lost", createdAt: { gte: startOfMonth } },
    }),
    prisma.retryAttempt.findMany({
      where: { shop, status: "recovered", recoveredAt: { gte: startOfMonth } },
    }),
    // Every cancel we intercepted this month, regardless of how it resolved.
    prisma.saveEvent.count({
      where: { shop, createdAt: { gte: startOfMonth } },
    }),
  ]);

  const savedMrr = saved.reduce((s, e) => s + (e.monthlyValue || 0), 0);
  const recoveredAmount = recoveredPayments.reduce((s, r) => s + (r.amount || 0), 0);
  const resolved = saved.length + lostCount;
  const saveRate = resolved ? Math.round((saved.length / resolved) * 100) : 0;

  return {
    recoveredRevenue: Math.round((savedMrr + recoveredAmount) * 100) / 100,
    subscribersSaved: saved.length,
    paymentsRecovered: recoveredPayments.length,
    savedMrr: Math.round(savedMrr * 100) / 100,
    recoveredPaymentAmount: Math.round(recoveredAmount * 100) / 100,
    saveRate,
    pendingRecoveries: await prisma.retryAttempt.count({
      where: { shop, status: "recovering" },
    }),
    offersShown: interceptedThisMonth,
  };
}

// Daily recovered-revenue series for the dashboard trend chart.
export async function getRecoveryTrend(shop, days = 14) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (days - 1));

  const [saves, retries] = await Promise.all([
    prisma.saveEvent.findMany({
      where: { shop, outcome: "saved", createdAt: { gte: since } },
    }),
    prisma.retryAttempt.findMany({
      where: { shop, status: "recovered", recoveredAt: { gte: since } },
    }),
  ]);

  const buckets = {};
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    buckets[d.toISOString().slice(0, 10)] = 0;
  }
  for (const s of saves) {
    const k = new Date(s.createdAt).toISOString().slice(0, 10);
    if (k in buckets) buckets[k] += s.monthlyValue || 0;
  }
  for (const r of retries) {
    const k = new Date(r.recoveredAt || r.createdAt).toISOString().slice(0, 10);
    if (k in buckets) buckets[k] += r.amount || 0;
  }
  return Object.entries(buckets).map(([date, amount]) => ({
    date,
    amount: Math.round(amount * 100) / 100,
  }));
}

// Why subscribers are trying to leave, and how well each reason saves.
export async function getCancelReasonStats(shop) {
  const events = await prisma.saveEvent.findMany({
    where: { shop, cancelReason: { not: null } },
  });
  const map = {};
  for (const e of events) {
    const r = e.cancelReason || "Other";
    if (!map[r]) map[r] = { reason: r, total: 0, saved: 0, value: 0 };
    map[r].total += 1;
    if (e.outcome === "saved") {
      map[r].saved += 1;
      map[r].value += e.monthlyValue || 0;
    }
  }
  return Object.values(map)
    .map((m) => ({ ...m, saveRate: m.total ? Math.round((m.saved / m.total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total);
}

export async function getRecentEvents(shop, limit = 25) {
  const [saves, retries] = await Promise.all([
    prisma.saveEvent.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: limit }),
    prisma.retryAttempt.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: limit }),
  ]);
  return { saves, retries };
}
