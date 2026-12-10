import { netProfitAfterPay } from "@/lib/money/seller-pay";
import type { DailyRecordRow, ProductCode } from "@/types/daily-records";

export type UnitCosts = Record<ProductCode, number>;

// A record's purchase cost per unit: the one snapshotted on it when it was created,
// or — for older records without a snapshot — the current cost.
export function recordUnitCost(row: Pick<DailyRecordRow, "purchaseCosts">, product: ProductCode, unitCosts: UnitCosts): number {
  return row.purchaseCosts?.[product] ?? unitCosts[product];
}

// Per-day deduction applied on top of the profit below: `grainsShareByDate` is one
// vehicle's part of a day's grains, the day's total grain cost (the Grains page total)
// divided by the vehicles it was bought for (the "V2" / "V3" next to it; see
// buildGrainsShareByDate). 0 for a day with no grain purchase.
export interface GrainsDeductions {
  grainsShareByDate: Record<string, number>;
}

// Profit actually earned on one record: for Queso and Yogurt, each sold unit's
// margin is its snapshotted sale price minus its purchase cost (snapshotted on the
// record too; older records fall back to the current cost passed in — see
// recordUnitCost); Milk & Mote has no cost
// data, so its revenue is added in full, then reduced by the record's own Milk cost
// (liters × price per liter, entered on the record) and the grains share above.
// Distinct from DailyRecordRow.totalRevenue, which is sold revenue plus unsold/"left"
// stock value, not profit — that one feeds the daily-winner comparison in
// daily-records.ts and is intentionally left untouched.
//
// Deliberately kept in its own, Prisma-free module (not daily-records.ts): this is
// imported by a client component (SaleRecordsSection), and daily-records.ts also
// exports the Prisma-backed getDailyRecordsData — importing from it client-side
// bundled @prisma/client into the browser chunk.

export function recordAdjustedRevenue(
  row: DailyRecordRow,
  unitCosts: UnitCosts,
  deductions?: GrainsDeductions,
): number {
  const quesoProfit = row.queso.revenue - row.queso.sold * recordUnitCost(row, "QUESO", unitCosts);
  const yogurtProfit = row.yogurt.revenue - row.yogurt.sold * recordUnitCost(row, "YOGURT", unitCosts);
  const milkCost = row.milkLiters * row.milkUnitCost;
  const grainsShare = deductions?.grainsShareByDate[row.date] ?? 0;

  // Rounded to whole bolivianos, like every Net profit figure.
  return Math.round(quesoProfit + yogurtProfit + row.milkMoteRevenue - milkCost - grainsShare);
}

// Each day's grains split by the vehicles they were bought for (the Grains page's
// "V3" → its total cost / 3), so every vehicle that went out carries the same part.
// Not rounded here: the vehicle's Neto is rounded once.
export function buildGrainsShareByDate(
  grainsCostByDay: Record<string, number>,
  vehiclesByDay: Record<string, number>,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [date, total] of Object.entries(grainsCostByDay)) {
    result[date] = total / Math.max(1, vehiclesByDay[date] ?? 1);
  }
  return result;
}

// A day's total Net profit after paying the sellers: the sum, over that day's records,
// of each record's Net profit minus its seller pay (the same "Neto − Pago"
// shown under each seller's name), keyed by YYYY-MM-DD. Shown in each day header of
// Sale Records (admin-only, like every Net profit figure). Each
// vehicle carries its part of the day's grains (see buildGrainsShareByDate).
export function buildNetProfitAfterPayByDate(
  rows: DailyRecordRow[],
  unitCosts: UnitCosts,
  deductions?: GrainsDeductions,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const row of rows) {
    const netProfit = recordAdjustedRevenue(row, unitCosts, deductions);
    result[row.date] = (result[row.date] ?? 0) + netProfitAfterPay(netProfit, row);
  }
  return result;
}
