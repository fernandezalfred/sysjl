import type { GrainProduct } from "@/types/admin";

// The cost per quartilla of each grain; null when it's not known yet.
export type GrainCostMap = Record<GrainProduct, number | null>;

export interface StoredGrainCosts {
  maizPelado?: number | null;
  maizCascara?: number | null;
  haba?: number | null;
}

export const GRAIN_COST_FIELDS: Record<GrainProduct, keyof StoredGrainCosts> = {
  MAIZ_CASCARA: "maizCascara",
  MAIZ_PELADO: "maizPelado",
  HABA: "haba",
};

// The company's set price per grain, or else the grain's last purchase cost (so the
// cost the admin last entered keeps working until a price is set at the top).
export function resolveGrainCosts(
  stored: StoredGrainCosts | null | undefined,
  lastPurchaseCosts: GrainCostMap,
): GrainCostMap {
  const result = {} as GrainCostMap;
  for (const [product, field] of Object.entries(GRAIN_COST_FIELDS) as [GrainProduct, keyof StoredGrainCosts][]) {
    result[product] = stored?.[field] ?? lastPurchaseCosts[product];
  }
  return result;
}

const PRICE_FORMAT = new Intl.NumberFormat("es-BO", {
  style: "currency",
  currency: "BOB",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

// "Bs 30,62": a price per quartilla keeps its cents (amounts elsewhere are whole Bs).
export function formatGrainCost(cost: number): string {
  return PRICE_FORMAT.format(cost);
}
