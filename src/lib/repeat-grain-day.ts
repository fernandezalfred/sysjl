import { prisma } from "@/lib/prisma";
import { formatBusinessDateKey } from "@/lib/dates";
import { GRAIN_PRODUCTS, planRepeatLastDay, type RepeatPlan } from "@/lib/repeat-purchases";
import { getGrainCosts } from "@/lib/money/grain-costs";
import type { GrainProduct } from "@/types/admin";

// No purchase day spans more than 24h, so this window before the latest purchase
// always covers that whole day.
const LAST_DAY_WINDOW_MS = 36 * 60 * 60 * 1000;

// Now, for each copied purchase: the grains registered together on the last day share
// one instant again (a millisecond apart per registration), so the vehicles count once.
function copiedRegistrationTimes(sources: Date[]): Date[] {
  const now = Date.now();
  const byRegistration = new Map<number, Date>();
  return sources.map((source) => {
    const key = source.getTime();
    let stamp = byRegistration.get(key);
    if (!stamp) {
      stamp = new Date(now + byRegistration.size);
      byRegistration.set(key, stamp);
    }
    return stamp;
  });
}

// Copies every grain purchase of the company's most recent purchase day into today
// (same item and quantity, at the grain's current price). Does nothing when there's nothing to copy or
// today already has grain purchases, so it never duplicates a day.
export async function repeatLastGrainDay(companyId: string, createdById: string): Promise<RepeatPlan> {
  const latest = await prisma.stockPurchase.findFirst({
    where: { companyId, product: { in: GRAIN_PRODUCTS } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (!latest) return { ok: false, reason: "nothingToCopy" };

  const recent = await prisma.stockPurchase.findMany({
    where: {
      companyId,
      product: { in: GRAIN_PRODUCTS },
      createdAt: { gte: new Date(latest.createdAt.getTime() - LAST_DAY_WINDOW_MS) },
    },
    orderBy: { createdAt: "asc" },
    select: { product: true, quantity: true, unitCost: true, vehicles: true, createdAt: true },
  });

  const plan = planRepeatLastDay(recent, formatBusinessDateKey(new Date()));
  if (!plan.ok) return plan;

  const costs = await getGrainCosts(companyId);
  const registeredAt = copiedRegistrationTimes(plan.purchases.map((p) => p.createdAt));
  await prisma.stockPurchase.createMany({
    data: plan.purchases.map((p, i) => ({
      product: p.product,
      quantity: p.quantity,
      unitCost: costs[p.product as GrainProduct] ?? p.unitCost,
      vehicles: p.vehicles ?? null,
      createdAt: registeredAt[i],
      companyId,
      createdById,
    })),
  });
  return plan;
}
