import { describe, expect, it } from "vitest";
import {
  dayVehicles,
  formatGramsInput,
  gramsDigits,
  gramsToQuartillas,
  planVehicleGrains,
  quartillasToGrams,
} from "@/lib/vehicle-grains";

function spent(plan: ReturnType<typeof planVehicleGrains>): number {
  if (!plan.ok) throw new Error("expected a plan");
  return plan.purchases.reduce((sum, p) => sum + p.quantity * p.unitCost, 0);
}

describe("planVehicleGrains", () => {
  it("splits the quartillas 60/30/10 so the money adds up to Bs 250 per vehicle", () => {
    // 0.6 × 30 + 0.3 × 25 + 0.1 × 45 = 30 Bs per quartilla → 250 / 30 quartillas.
    const plan = planVehicleGrains(1, { MAIZ_CASCARA: 30, MAIZ_PELADO: 25, HABA: 45 });
    if (!plan.ok) throw new Error("expected a plan");
    expect(plan.total).toBe(250);
    expect(plan.purchases.map(({ product, unitCost, quantity }) => ({ product, unitCost, quantity }))).toEqual([
      { product: "MAIZ_CASCARA", unitCost: 30, quantity: 5 },
      { product: "MAIZ_PELADO", unitCost: 25, quantity: 2.5 },
      { product: "HABA", unitCost: 45, quantity: 0.833 },
    ]);
    expect(plan.purchases.map((p) => Math.round(p.amount))).toEqual([150, 63, 38]);
  });

  it("scales with the vehicles, stays within cents of the total and Haba costs over half of pelado", () => {
    const plan = planVehicleGrains(3, { MAIZ_CASCARA: 30.62, MAIZ_PELADO: 26.25, HABA: 45 });
    if (!plan.ok) throw new Error("expected a plan");
    expect(plan.total).toBe(750);
    expect(Math.abs(spent(plan) - 750)).toBeLessThan(0.1);
    const amount = (product: string) => plan.purchases.find((p) => p.product === product)?.amount ?? 0;
    expect(amount("HABA")).toBeGreaterThan(amount("MAIZ_PELADO") / 2);
  });

  it("refuses when a grain's cost is unknown or zero", () => {
    expect(planVehicleGrains(1, { MAIZ_CASCARA: null, MAIZ_PELADO: 25, HABA: 45 })).toEqual({ ok: false, reason: "missingCosts" });
    expect(planVehicleGrains(1, { MAIZ_CASCARA: 30, MAIZ_PELADO: 0, HABA: 45 })).toEqual({ ok: false, reason: "missingCosts" });
    expect(planVehicleGrains(1, { MAIZ_CASCARA: 30, MAIZ_PELADO: 25, HABA: null })).toEqual({ ok: false, reason: "missingCosts" });
  });
});

describe("dayVehicles", () => {
  const A = "2026-12-09T14:00:00.000Z";
  const B = "2026-12-09T18:00:00.000Z";

  it("counts the grains saved together once", () => {
    expect(
      dayVehicles([
        { vehicles: 2, registeredAt: A },
        { vehicles: 2, registeredAt: A },
        { vehicles: 2, registeredAt: A },
      ], 500),
    ).toBe(2);
  });

  it("adds up separate registrations of the day", () => {
    expect(dayVehicles([{ vehicles: 2, registeredAt: A }, { vehicles: 1, registeredAt: B }], 750)).toBe(3);
  });

  it("leaves out purchases without a vehicle count", () => {
    expect(dayVehicles([{ vehicles: null, registeredAt: A }, { vehicles: 1, registeredAt: B }], 600)).toBe(1);
  });

  it("guesses an older day from its total cost: under Bs 300 is 1, otherwise 2", () => {
    const older = [{ vehicles: null, registeredAt: A }];
    expect(dayVehicles(older, 299.9)).toBe(1);
    expect(dayVehicles(older, 300)).toBe(2);
    expect(dayVehicles(older, 411)).toBe(2);
  });

  it("treats a missing count (older documents) like no count, never NaN", () => {
    expect(dayVehicles([{ registeredAt: A }, { vehicles: undefined, registeredAt: A }], 200)).toBe(1);
  });
});

describe("grams and quartillas", () => {
  it("turns 2700 g into 1 quartilla and back", () => {
    expect(gramsToQuartillas("2700")).toBe("1");
    expect(quartillasToGrams("1")).toBe("2700");
  });

  it("keeps quartillas to 3 decimals and grams whole", () => {
    expect(gramsToQuartillas("1000")).toBe("0.37");
    expect(gramsToQuartillas("4000")).toBe("1.481");
    expect(quartillasToGrams("4.879")).toBe("13173");
  });

  it("leaves the other box empty for empty or non-numeric text", () => {
    expect(gramsToQuartillas("")).toBe("");
    expect(quartillasToGrams(" ")).toBe("");
    expect(quartillasToGrams("abc")).toBe("");
  });
});

describe("formatGramsInput", () => {
  it("puts a dot every three digits", () => {
    expect(formatGramsInput("2700")).toBe("2.700");
    expect(formatGramsInput("13173")).toBe("13.173");
    expect(formatGramsInput("1234567")).toBe("1.234.567");
    expect(formatGramsInput("950")).toBe("950");
  });

  it("drops anything that isn't a digit and leading zeros", () => {
    expect(formatGramsInput("13.1734")).toBe("131.734");
    expect(formatGramsInput("2 700 g")).toBe("2.700");
    expect(formatGramsInput("007")).toBe("7");
    expect(formatGramsInput("0")).toBe("0");
    expect(formatGramsInput("")).toBe("");
  });

  it("reads back the plain number", () => {
    expect(gramsDigits("13.173")).toBe("13173");
  });
});
