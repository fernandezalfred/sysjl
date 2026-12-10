import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    stockPurchase: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { getGrainsByDay } from "@/lib/money/stock";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getGrainsByDay", () => {
  it("sums grain cost per Bolivia day, keeping an evening purchase on its local day", async () => {
    prismaMock.stockPurchase.findMany.mockResolvedValue([
      { product: "MAIZ_PELADO", quantity: 4, unitCost: 26.25, createdAt: new Date("2026-11-06T00:16:41Z") },
      { product: "HABA", quantity: 10, unitCost: 30, createdAt: new Date("2026-11-06T00:17:03Z") },
      { product: "MAIZ_CASCARA", quantity: 2, unitCost: 10, createdAt: new Date("2026-11-06T15:00:00Z") },
    ]);

    const grains = await getGrainsByDay("c1");
    expect(grains.costByDay).toEqual({ "2026-11-05": 405, "2026-11-06": 20 });
    // No vehicle count on these: Bs 405 guesses V2, Bs 20 V1.
    expect(grains.vehiclesByDay).toEqual({ "2026-11-05": 2, "2026-11-06": 1 });
    expect(prismaMock.stockPurchase.findMany.mock.calls[0][0].where.companyId).toBe("c1");
  });

  it("counts each registration's vehicles once per day, not once per grain", async () => {
    const at = new Date("2026-11-10T14:00:00Z");
    const later = new Date("2026-11-10T16:00:00Z");
    prismaMock.stockPurchase.findMany.mockResolvedValue([
      { quantity: 3, unitCost: 25, vehicles: 2, createdAt: at },
      { quantity: 1, unitCost: 45, vehicles: 2, createdAt: at },
      { quantity: 2, unitCost: 25, vehicles: 1, createdAt: later },
    ]);

    expect((await getGrainsByDay("c1")).vehiclesByDay).toEqual({ "2026-11-10": 3 });
  });
});
