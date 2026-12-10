import { prisma } from "@/lib/prisma";
import { formatBusinessDateKey } from "@/lib/dates";
import { dayVehicles, type VehicleRegistration } from "@/lib/vehicle-grains";
import type { Product } from "@prisma/client";

const GRAIN_PRODUCTS: Product[] = ["MAIZ_PELADO", "MAIZ_CASCARA", "HABA"];

// The most recent StockPurchase entry's unitCost. Only a fallback for Queso/Yogurt
// now: their purchase cost is set on /dashboard (ProductPrice.purchaseCost), and
// this keeps the cost of their last recorded purchase until the admin sets one.
export async function getLatestUnitCost(product: Product, companyId: string): Promise<number> {
  const latest = await prisma.stockPurchase.findFirst({
    where: { companyId, product },
    orderBy: { createdAt: "desc" },
    select: { unitCost: true },
  });

  return latest?.unitCost ?? 0;
}

export interface GrainsByDay {
  // Total grain purchase cost (quantity × unitCost, all three grains) per business day.
  costByDay: Record<string, number>;
  // The vehicles each day's grains were for (the Grains page's "V2"; see dayVehicles).
  vehiclesByDay: Record<string, number>;
}

// Each business day's (Bolivia) grains: their total cost and how many vehicles they
// were for, so each vehicle's Neto carries its part (see buildGrainsShareByDate).
export async function getGrainsByDay(companyId: string): Promise<GrainsByDay> {
  const purchases = await prisma.stockPurchase.findMany({
    where: { companyId, product: { in: GRAIN_PRODUCTS } },
    select: { quantity: true, unitCost: true, vehicles: true, createdAt: true },
  });

  const byDay = new Map<string, { cost: number; registrations: VehicleRegistration[] }>();
  for (const purchase of purchases) {
    const key = formatBusinessDateKey(purchase.createdAt);
    const day = byDay.get(key) ?? { cost: 0, registrations: [] };
    day.cost += purchase.quantity * purchase.unitCost;
    day.registrations.push({ vehicles: purchase.vehicles, registeredAt: purchase.createdAt.toISOString() });
    byDay.set(key, day);
  }

  const result: GrainsByDay = { costByDay: {}, vehiclesByDay: {} };
  for (const [key, day] of byDay) {
    result.costByDay[key] = day.cost;
    result.vehiclesByDay[key] = dayVehicles(day.registrations, day.cost);
  }
  return result;
}
