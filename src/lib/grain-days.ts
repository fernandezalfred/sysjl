import type { GrainCostMap } from "@/lib/grain-costs";
import { dayVehicles } from "@/lib/vehicle-grains";
import type { GrainProduct, StockPurchaseRow } from "@/types/admin";

export const GRAINS: GrainProduct[] = ["MAIZ_CASCARA", "MAIZ_PELADO", "HABA"];

export type GrainQuantities = Record<GrainProduct, number>;

// One row of the Grains history: every grain purchase of a business day together.
export interface GrainDay {
  date: string;
  // Quartillas per grain over the day (0 = not bought).
  quantities: GrainQuantities;
  // What a quartilla cost that day per grain (weighted by quantity); null if not bought.
  unitCosts: GrainCostMap;
  totalCost: number;
  vehicles: number;
  createdByNames: string[];
}

function emptyQuantities(): GrainQuantities {
  return { MAIZ_CASCARA: 0, MAIZ_PELADO: 0, HABA: 0 };
}

function toGrainDay(date: string, rows: StockPurchaseRow[]): GrainDay {
  const quantities = emptyQuantities();
  const spent = emptyQuantities();
  for (const row of rows) {
    const grain = row.product as GrainProduct;
    if (!(grain in quantities)) continue;
    quantities[grain] += row.quantity;
    spent[grain] += row.quantity * row.unitCost;
  }
  const unitCosts = {} as GrainCostMap;
  for (const grain of GRAINS) unitCosts[grain] = quantities[grain] > 0 ? spent[grain] / quantities[grain] : null;
  const totalCost = GRAINS.reduce((sum, grain) => sum + spent[grain], 0);
  return {
    date,
    quantities,
    unitCosts,
    totalCost,
    vehicles: dayVehicles(rows, totalCost),
    createdByNames: [...new Set(rows.map((row) => row.createdByName))],
  };
}

// The purchases (newest first) as one row per business day, newest day first.
export function groupGrainDays(purchases: StockPurchaseRow[]): GrainDay[] {
  const byDay = new Map<string, StockPurchaseRow[]>();
  for (const purchase of purchases) {
    const day = byDay.get(purchase.createdAtDate);
    if (day) day.push(purchase);
    else byDay.set(purchase.createdAtDate, [purchase]);
  }
  return [...byDay.entries()].map(([date, rows]) => toGrainDay(date, rows)).sort((a, b) => b.date.localeCompare(a.date));
}

export interface StoredGrainPurchase {
  id: string;
  product: GrainProduct;
  quantity: number;
  unitCost: number;
}

export type GrainDayUpdatePlan =
  | {
      ok: true;
      updates: { id: string; quantity: number; unitCost: number }[];
      deleteIds: string[];
      creates: { product: GrainProduct; quantity: number; unitCost: number }[];
    }
  | { ok: false; reason: "missingCost" };

// Turns a day's purchases into the edited quantities, one purchase per grain: a grain
// already bought keeps one purchase at the day's (weighted) cost, so changing the
// quantity never reprices it; a grain set to 0 is removed; a newly added grain costs
// its current price (refused when it has none).
export function planGrainDayUpdate(
  existing: StoredGrainPurchase[],
  quantities: GrainQuantities,
  currentCosts: GrainCostMap,
): GrainDayUpdatePlan {
  const updates: { id: string; quantity: number; unitCost: number }[] = [];
  const deleteIds: string[] = [];
  const creates: { product: GrainProduct; quantity: number; unitCost: number }[] = [];

  for (const grain of GRAINS) {
    const rows = existing.filter((row) => row.product === grain);
    const quantity = quantities[grain];
    if (quantity <= 0) {
      deleteIds.push(...rows.map((row) => row.id));
      continue;
    }
    if (rows.length === 0) {
      const unitCost = currentCosts[grain];
      if (unitCost === null) return { ok: false, reason: "missingCost" };
      creates.push({ product: grain, quantity, unitCost });
      continue;
    }
    const bought = rows.reduce((sum, row) => sum + row.quantity, 0);
    const spent = rows.reduce((sum, row) => sum + row.quantity * row.unitCost, 0);
    const unitCost = bought > 0 ? Math.round((spent / bought) * 10000) / 10000 : rows[0].unitCost;
    updates.push({ id: rows[0].id, quantity, unitCost });
    deleteIds.push(...rows.slice(1).map((row) => row.id));
  }
  return { ok: true, updates, deleteIds, creates };
}
