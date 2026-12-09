import type { GrainCostMap } from "@/lib/grain-costs";
import type { GrainProduct } from "@/types/admin";

// Each vehicle that goes out uses Bs 250 of grains. The shares are of quartillas
// (Maíz con cáscara the most, then Maíz pelado, Haba much less); since Haba costs
// more per quartilla, its share of the money is larger than its share of quartillas.
export const BS_PER_VEHICLE = 250;
export const MAX_VEHICLES = 10;
export const VEHICLE_GRAIN_SHARES: { product: GrainProduct; share: number }[] = [
  { product: "MAIZ_CASCARA", share: 0.6 },
  { product: "MAIZ_PELADO", share: 0.3 },
  { product: "HABA", share: 0.1 },
];

export interface VehicleGrainPurchase {
  product: GrainProduct;
  quantity: number;
  unitCost: number;
  amount: number;
}

export type VehicleGrainPlan =
  | { ok: true; total: number; purchases: VehicleGrainPurchase[] }
  | { ok: false; reason: "missingCosts" };

// Quartillas are kept to 3 decimals: the total stays within a few cents of the exact
// Bs amount, which is shown in whole bolivianos anyway.
function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}

// The grain purchases worth `vehicles` × Bs 250: the quartillas are split by share
// and priced at each grain's current cost, so the money adds up to the total.
// A missing or zero cost can't be priced: refused.
export function planVehicleGrains(vehicles: number, costs: GrainCostMap): VehicleGrainPlan {
  if (VEHICLE_GRAIN_SHARES.some(({ product }) => !costs[product])) return { ok: false, reason: "missingCosts" };
  const total = vehicles * BS_PER_VEHICLE;
  const costPerQuartilla = VEHICLE_GRAIN_SHARES.reduce(
    (sum, { product, share }) => sum + share * (costs[product] as number),
    0,
  );
  const quartillas = total / costPerQuartilla;
  const purchases = VEHICLE_GRAIN_SHARES.map(({ product, share }) => {
    const unitCost = costs[product] as number;
    const quantity = quartillas * share;
    return { product, unitCost, amount: quantity * unitCost, quantity: roundQuantity(quantity) };
  });
  return { ok: true, total, purchases };
}

export interface VehicleRegistration {
  // Missing (undefined) on documents saved before the field existed.
  vehicles?: number | null;
  // The registration's instant: the grains saved together share it.
  registeredAt: string;
}

// Older days were registered without a vehicle count: under Bs 300 of grains was
// one vehicle, more was two.
export const ONE_VEHICLE_MAX_COST = 300;

// How many vehicles a day's grain purchases were for: each registration counted once
// (not once per grain), purchases without a vehicle count left out; a day where none
// has one is guessed from its total cost (see ONE_VEHICLE_MAX_COST).
export function dayVehicles(purchases: VehicleRegistration[], totalCost: number): number {
  const byRegistration = new Map<string, number>();
  for (const { vehicles, registeredAt } of purchases) {
    if (typeof vehicles === "number" && vehicles > 0) byRegistration.set(registeredAt, Math.max(vehicles, byRegistration.get(registeredAt) ?? 0));
  }
  if (byRegistration.size === 0) return totalCost < ONE_VEHICLE_MAX_COST ? 1 : 2;
  return [...byRegistration.values()].reduce((sum, n) => sum + n, 0);
}

// A quartilla weighs 2700 g; the purchase form can take either.
export const GRAMS_PER_QUARTILLA = 2700;

// Typed text → the other unit, as text for the other input ("" when not a number).
// Quartillas keep 3 decimals (as stored), grams are whole.
export function quartillasToGrams(quartillas: string): string {
  const value = Number(quartillas);
  return quartillas.trim() === "" || !Number.isFinite(value) ? "" : String(Math.round(value * GRAMS_PER_QUARTILLA));
}

export function gramsToQuartillas(grams: string): string {
  const value = Number(grams);
  return grams.trim() === "" || !Number.isFinite(value) ? "" : String(roundQuantity(value / GRAMS_PER_QUARTILLA));
}

// Grams are typed whole, shown with a dot every three digits ("13.173"). Anything
// that isn't a digit is dropped, so pasting "13.173" or "13 173" reads 13173.
export function formatGramsInput(text: string): string {
  const digits = text.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// The plain number of a grams box ("13.173" → "13173").
export function gramsDigits(text: string): string {
  return text.replace(/\D/g, "");
}
