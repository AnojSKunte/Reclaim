import prisma from "../db.server";

export async function getSettings(shop) {
  const existing = await prisma.shopSettings.findUnique({ where: { shop } });
  if (existing) return existing;
  return prisma.shopSettings.create({ data: { shop } });
}

export async function saveSettings(shop, values) {
  const data = {
    offerPause: values.offerPause ?? true,
    offerSwap: values.offerSwap ?? true,
    offerDiscount: values.offerDiscount ?? true,
    offerSkip: values.offerSkip ?? true,
    offerFrequency: values.offerFrequency ?? true,
    discountPercent: Number(values.discountPercent ?? 20),
    pauseMaxCycles: Number(values.pauseMaxCycles ?? 1),
    frequencyTargetDays: Number(values.frequencyTargetDays ?? 60),
    swapVariantId: values.swapVariantId?.trim() || null,
    swapSellingPlanId: values.swapSellingPlanId?.trim() || null,
    winbackEnabled: values.winbackEnabled ?? true,
    winbackPercent: Number(values.winbackPercent ?? 15),
    brandColor: values.brandColor?.trim() || "#127A45",
    saveHeadline: values.saveHeadline?.trim() || "Before you go",
    retryEnabled: values.retryEnabled ?? true,
    retrySchedule: values.retrySchedule ?? "1,3,5,7",
    dunningEmail: values.dunningEmail ?? true,
    currency: values.currency ?? "USD",
  };
  return prisma.shopSettings.upsert({
    where: { shop },
    update: data,
    create: { shop, ...data },
  });
}
