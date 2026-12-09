import { describe, expect, it } from "vitest";
import { groupGrainDays, planGrainDayUpdate } from "@/lib/grain-days";
import type { StockPurchaseRow } from "@/types/admin";

function row(fields: Partial<StockPurchaseRow>): StockPurchaseRow {
  return {
    id: "p",
    product: "MAIZ_CASCARA",
    quantity: 1,
    unitCost: 30,
    vehicles: null,
    registeredAt: "2026-12-09T14:00:00.000Z",
    createdByName: "Ana",
    createdAtFormatted: "",
    createdAtDate: "2026-12-09",
    ...fields,
  };
}

describe("groupGrainDays", () => {
  it("makes one row per day with each grain's quartillas, cost and vehicles", () => {
    const days = groupGrainDays([
      row({ product: "MAIZ_CASCARA", quantity: 4, unitCost: 30, vehicles: 2 }),
      row({ product: "MAIZ_PELADO", quantity: 2, unitCost: 25, vehicles: 2, createdByName: "Luis" }),
      row({ product: "MAIZ_CASCARA", quantity: 6, unitCost: 32, vehicles: 2 }),
      row({ createdAtDate: "2026-12-08", quantity: 1 }),
    ]);
    expect(days.map((day) => day.date)).toEqual(["2026-12-09", "2026-12-08"]);
    expect(days[0].quantities).toEqual({ MAIZ_CASCARA: 10, MAIZ_PELADO: 2, HABA: 0 });
    expect(days[0].unitCosts).toEqual({ MAIZ_CASCARA: 31.2, MAIZ_PELADO: 25, HABA: null });
    expect(days[0].totalCost).toBe(4 * 30 + 6 * 32 + 2 * 25);
    expect(days[0].vehicles).toBe(2);
    expect(days[0].createdByNames).toEqual(["Ana", "Luis"]);
    expect(days[1].vehicles).toBe(1);
  });
});

describe("planGrainDayUpdate", () => {
  const COSTS = { MAIZ_CASCARA: 40, MAIZ_PELADO: 40, HABA: 45 };

  it("keeps one purchase per grain at the day's cost, removes zeroed grains and adds new ones at today's price", () => {
    const plan = planGrainDayUpdate(
      [
        { id: "a", product: "MAIZ_CASCARA", quantity: 4, unitCost: 30 },
        { id: "b", product: "MAIZ_CASCARA", quantity: 6, unitCost: 32 },
        { id: "c", product: "MAIZ_PELADO", quantity: 2, unitCost: 25 },
      ],
      { MAIZ_CASCARA: 8, MAIZ_PELADO: 0, HABA: 1 },
      COSTS,
    );
    expect(plan).toEqual({
      ok: true,
      updates: [{ id: "a", quantity: 8, unitCost: 31.2 }],
      deleteIds: ["b", "c"],
      creates: [{ product: "HABA", quantity: 1, unitCost: 45 }],
    });
  });

  it("refuses to add a grain that has no price", () => {
    expect(
      planGrainDayUpdate([], { MAIZ_CASCARA: 0, MAIZ_PELADO: 0, HABA: 1 }, { ...COSTS, HABA: null }),
    ).toEqual({ ok: false, reason: "missingCost" });
  });
});
