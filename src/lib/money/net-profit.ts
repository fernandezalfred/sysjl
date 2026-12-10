import { buildGrainsShareByDate, type GrainsDeductions, type UnitCosts } from "@/lib/money/revenue";
import { getCurrentPurchaseCosts } from "@/lib/money/product-prices";
import { getGrainsByDay } from "@/lib/money/stock";

export interface NetProfitInputs {
  unitCosts: UnitCosts;
  deductions: GrainsDeductions;
}

// Everything recordAdjustedRevenue needs for each vehicle's Neto: purchase costs per
// unit and each day's grains per vehicle (the day's total / its "V"), read live from
// the database so a changed cost or quantity is reflected immediately. Cost data is
// admin-only — callers must gate this on the admin role.
export async function getNetProfitInputs(companyId: string): Promise<NetProfitInputs> {
  const [purchaseCosts, grains] = await Promise.all([
    getCurrentPurchaseCosts(companyId),
    getGrainsByDay(companyId),
  ]);

  return {
    unitCosts: purchaseCosts,
    deductions: { grainsShareByDate: buildGrainsShareByDate(grains.costByDay, grains.vehiclesByDay) },
  };
}
