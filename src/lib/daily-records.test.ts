import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: { dailyWorkRecord: { findMany: vi.fn() } },
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

import { buildDailyRecords, getDailyRecordsData } from "@/lib/daily-records";
import { recordsVisibleTo, toSellerView } from "@/lib/seller-view";
import type { SaleRecord } from "@/types/daily-records";

const MOCK_WORK_RECORDS = [
  {
    id: "wr1",
    date: new Date("2026-10-27T00:00:00.000Z"),
    userId: "u1",
    quesoTaken: 80,
    quesoRemaining: 12,
    yogurtTaken: 60,
    yogurtRemaining: 5,
    totalSold: 123,
    milkLiters: 30,
    milkUnitCost: 7,
    quesoSalePrice: 9,
    yogurtSalePrice: 33,
    createdAt: new Date("2026-10-27T08:00:00.000Z"),
    user: { name: "Carla Mamani" },
  },
  {
    id: "wr2",
    date: new Date("2026-10-27T00:00:00.000Z"),
    userId: "u2",
    quesoTaken: 70,
    quesoRemaining: 20,
    yogurtTaken: 50,
    yogurtRemaining: 18,
    totalSold: 82,
    quesoSalePrice: 9,
    yogurtSalePrice: 33,
    createdAt: new Date("2026-10-27T09:00:00.000Z"),
    user: { name: "Jorge Quispe" },
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.dailyWorkRecord.findMany.mockResolvedValue(MOCK_WORK_RECORDS);
});

const record = (overrides: Partial<SaleRecord>): SaleRecord => ({
  id: "r1",
  workRecordId: "wr1",
  payPaid: false,
  payEnabled: true,
  payRules: null,
  payBonus: 0,
  totalSold: 8,
  createdAt: "2026-10-27T10:00:00.000Z",
  date: "2026-10-27",
  userId: "u1",
  userName: "Test User",
  product: "QUESO",
  unitPrice: 9,
  quantityTaken: 10,
  quantityRemaining: 2,
  milkLiters: 0,
  milkUnitCost: 0,
  ...overrides,
});

describe("buildDailyRecords", () => {
  it("merges a user's same-day Queso and Yogurt records into one row with combined revenue", () => {
    const records = [
      record({ id: "r1", date: "2026-10-27", userId: "u1", userName: "Carla", product: "QUESO", unitPrice: 9, quantityTaken: 80, quantityRemaining: 12, totalSold: 3000 }),
      record({ id: "r2", date: "2026-10-27", userId: "u1", userName: "Carla", product: "YOGURT", unitPrice: 33, quantityTaken: 60, quantityRemaining: 5, totalSold: 3000 }),
    ];

    const rows = buildDailyRecords(records);

    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row.queso).toEqual({ taken: 80, remaining: 12, sold: 68, revenue: 612, remainingValue: 108 });
    expect(row.yogurt).toEqual({ taken: 60, remaining: 5, sold: 55, revenue: 1815, remainingValue: 165 });
    // Milk + Mote have no dedicated inputs: their revenue is totalSold minus Queso's and Yogurt's own revenue
    expect(row.milkMoteRevenue).toBe(3000 - 612 - 1815); // 573
    // totalRevenue combines sold revenue (incl. Milk + Mote) and leftover (unsold) stock value
    expect(row.totalRevenue).toBe(612 + 108 + 1815 + 165 + 573);
  });

  it("keeps a missing product as a zeroed breakdown instead of merging across users or days", () => {
    const records = [
      record({ id: "r1", date: "2026-10-27", userId: "u1", userName: "Carla", product: "QUESO" }),
      record({ id: "r2", date: "2026-10-26", userId: "u1", userName: "Carla", product: "YOGURT" }),
    ];

    const rows = buildDailyRecords(records);

    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.yogurt.taken === 0 || r.queso.taken === 0)).toBe(true);
  });

  it("marks the row with the highest Total Revenue as the day's winner", () => {
    const records = [
      record({ id: "r1", date: "2026-10-27", userId: "u1", userName: "Carla", quantityRemaining: 0, totalSold: 100 }),
      record({ id: "r2", date: "2026-10-27", userId: "u2", userName: "Jorge", quantityRemaining: 0, totalSold: 50 }),
    ];

    const rows = buildDailyRecords(records);

    expect(rows.find((r) => r.userId === "u1")!.isDailyWinner).toBe(true);
    expect(rows.find((r) => r.userId === "u2")!.isDailyWinner).toBe(false);
    // Winner beat the runner-up by 100 - 50 = 50; carried on every row for that day.
    expect(rows.find((r) => r.userId === "u1")!.winnerMargin).toBe(50);
    expect(rows.find((r) => r.userId === "u2")!.winnerMargin).toBe(50);
  });

  it("shares the win when two rows tie on Total Revenue for the same day", () => {
    const records = [
      record({ id: "r1", date: "2026-10-27", userId: "u1", userName: "Carla", quantityRemaining: 0, totalSold: 100 }),
      record({ id: "r2", date: "2026-10-27", userId: "u2", userName: "Jorge", quantityRemaining: 0, totalSold: 100 }),
    ];

    const rows = buildDailyRecords(records);

    expect(rows.every((r) => r.isDailyWinner)).toBe(true);
    // No lower-ranked competitor to measure a margin against.
    expect(rows.every((r) => r.winnerMargin === null)).toBe(true);
    expect(rows.every((r) => r.lossMargin === null)).toBe(true);
  });

  it("gives each loser how far behind the winner they ended", () => {
    const records = [
      record({ id: "r1", date: "2026-10-27", userId: "u1", userName: "Carla", quantityRemaining: 0, totalSold: 100 }),
      record({ id: "r2", date: "2026-10-27", userId: "u2", userName: "Jorge", quantityRemaining: 0, totalSold: 70 }),
      record({ id: "r3", date: "2026-10-27", userId: "u3", userName: "Ana", quantityRemaining: 0, totalSold: 40 }),
    ];

    const rows = buildDailyRecords(records);
    const lossByUser = Object.fromEntries(rows.map((r) => [r.userId, r.lossMargin]));

    expect(lossByUser).toEqual({ u1: null, u2: 30, u3: 60 });
  });

  it("has no loser on a day with a single record", () => {
    const rows = buildDailyRecords([record({ id: "r1", date: "2026-10-27", userId: "u1", totalSold: 100 })]);
    expect(rows[0].lossMargin).toBeNull();
  });

  it("determines the winner independently per day", () => {
    const records = [
      // u1 wins 2026-10-26 with a far lower totalSold than either row on 2026-10-27.
      record({ id: "r0", date: "2026-10-26", userId: "u0", userName: "Low", quantityRemaining: 0, totalSold: 20 }),
      record({ id: "r1", date: "2026-10-26", userId: "u1", userName: "Carla", quantityRemaining: 0, totalSold: 100 }),
      record({ id: "r2", date: "2026-10-27", userId: "u2", userName: "Jorge", quantityRemaining: 0, totalSold: 500 }),
      record({ id: "r3", date: "2026-10-27", userId: "u3", userName: "Ana", quantityRemaining: 0, totalSold: 600 }),
    ];

    const rows = buildDailyRecords(records);

    expect(rows.find((r) => r.userId === "u1")!.isDailyWinner).toBe(true);
    expect(rows.find((r) => r.userId === "u2")!.isDailyWinner).toBe(false);
    expect(rows.find((r) => r.userId === "u3")!.isDailyWinner).toBe(true);
    // u1 beat u0 by 100 - 20 = 80; u3 beat u2 by 600 - 500 = 100.
    expect(rows.find((r) => r.userId === "u1")!.winnerMargin).toBe(80);
    expect(rows.find((r) => r.userId === "u3")!.winnerMargin).toBe(100);
  });

  it("does not mark a winner when a day has only a single record", () => {
    const records = [
      record({ id: "r1", date: "2026-10-26", userId: "u1", userName: "Carla", quantityRemaining: 0, totalSold: 100 }),
    ];

    const rows = buildDailyRecords(records);

    expect(rows[0].isDailyWinner).toBe(false);
    expect(rows[0].winnerMargin).toBeNull();
  });

  it("picks the winner and margin by totalRevenue (sold + unsold stock value), not by totalSold alone", () => {
    // Real 2026-10-28 data: Raul sold less revenue-wise before leftovers (2930) than
    // his totalRevenue once unsold stock is counted (3524); same for Daniel (2825 / 3254).
    const records = [
      record({ id: "r1a", date: "2026-10-28", userId: "raul", userName: "Raul", product: "QUESO", unitPrice: 9, quantityTaken: 150, quantityRemaining: 0, totalSold: 2930 }),
      record({ id: "r1b", date: "2026-10-28", userId: "raul", userName: "Raul", product: "YOGURT", unitPrice: 33, quantityTaken: 30, quantityRemaining: 18, totalSold: 2930 }),
      record({ id: "r2a", date: "2026-10-28", userId: "daniel", userName: "Daniel", product: "QUESO", unitPrice: 9, quantityTaken: 150, quantityRemaining: 0, totalSold: 2825 }),
      record({ id: "r2b", date: "2026-10-28", userId: "daniel", userName: "Daniel", product: "YOGURT", unitPrice: 33, quantityTaken: 30, quantityRemaining: 13, totalSold: 2825 }),
    ];

    const rows = buildDailyRecords(records);
    const raul = rows.find((r) => r.userId === "raul")!;
    const daniel = rows.find((r) => r.userId === "daniel")!;

    expect(raul.totalRevenue).toBe(3524);
    expect(daniel.totalRevenue).toBe(3254);
    expect(raul.isDailyWinner).toBe(true);
    expect(raul.winnerMargin).toBe(270); // 3524 - 3254, not 2930 - 2825 = 105
    expect(daniel.isDailyWinner).toBe(false);
  });

  it("puts the most recently created row first, even if its date is older", () => {
    const records = [
      record({
        id: "r1",
        userId: "u1",
        userName: "Carla",
        date: "2026-10-27",
        createdAt: "2026-10-27T08:00:00.000Z",
      }),
      record({
        id: "r2",
        userId: "u2",
        userName: "Jorge",
        date: "2026-10-20",
        createdAt: "2026-10-27T09:00:00.000Z",
      }),
    ];

    const rows = buildDailyRecords(records);

    expect(rows[0].userId).toBe("u2");
    expect(rows[1].userId).toBe("u1");
  });
});

describe("getDailyRecordsData", () => {
  it("marks a record's pay as paid only when payPaidAt is set", async () => {
    prismaMock.dailyWorkRecord.findMany.mockResolvedValue([
      { ...MOCK_WORK_RECORDS[0], payPaidAt: new Date("2026-10-28T12:00:00.000Z") },
      { ...MOCK_WORK_RECORDS[1], payPaidAt: null },
    ]);
    const data = await getDailyRecordsData("c1");
    expect(prismaMock.dailyWorkRecord.findMany.mock.calls[0][0].where).toEqual({ companyId: "c1" });
    const paidByUser = Object.fromEntries(data.dailyRecords.map((r) => [r.userId, r.payPaid]));
    expect(paidByUser).toEqual({ u1: true, u2: false });
  });

  it("has no pay only on records created with worker pay off (older records are paid)", async () => {
    prismaMock.dailyWorkRecord.findMany.mockResolvedValue([
      { ...MOCK_WORK_RECORDS[0], payEnabled: false },
      { ...MOCK_WORK_RECORDS[1], payEnabled: null },
    ]);
    const data = await getDailyRecordsData("c1");
    const payByUser = Object.fromEntries(data.dailyRecords.map((r) => [r.userId, r.payEnabled]));
    expect(payByUser).toEqual({ u1: false, u2: true });
  });

  it("builds one row per user per day from every work record", async () => {
    const data = await getDailyRecordsData("c1");

    const sumOfUserRevenue = data.dailyRecords.reduce((sum, u) => sum + u.queso.revenue + u.yogurt.revenue, 0);
    expect(data.dailyRecords).toHaveLength(2);
    expect(sumOfUserRevenue).toBe((80 - 12) * 9 + (60 - 5) * 33 + (70 - 20) * 9 + (50 - 18) * 33);
  });

  it("uses each record's own snapshotted sale price, not a hardcoded constant", async () => {
    prismaMock.dailyWorkRecord.findMany.mockResolvedValue([
      { ...MOCK_WORK_RECORDS[0], quesoSalePrice: 15, yogurtSalePrice: 40 },
    ]);

    const data = await getDailyRecordsData("c1");
    const row = data.dailyRecords.find((r) => r.userId === "u1")!;

    expect(row.queso.revenue).toBe((80 - 12) * 15);
    expect(row.yogurt.revenue).toBe((60 - 5) * 40);
  });
});

describe("recordsVisibleTo", () => {
  const rows = buildDailyRecords([
    record({ id: "r1", date: "2026-10-27", userId: "u1", userName: "Carla", quantityRemaining: 0, totalSold: 100 }),
    record({ id: "r2", date: "2026-10-27", userId: "u2", userName: "Jorge", quantityRemaining: 0, totalSold: 50 }),
  ]);

  it("gives an admin every row", () => {
    expect(recordsVisibleTo(rows, "admin-1", true)).toHaveLength(2);
  });

  it("gives a seller only their own rows, keeping the winner worked out against everyone", () => {
    const visible = recordsVisibleTo(rows, "u2", false);
    expect(visible.map((r) => r.userId)).toEqual(["u2"]);
    expect(visible[0].isDailyWinner).toBe(false);
    expect(visible[0].isDailyLoser).toBe(true);
    expect(visible[0].lossMargin).toBe(50);
  });

  it("gives a signed-out viewer nothing", () => {
    expect(recordsVisibleTo(rows, null, false)).toEqual([]);
  });
});

describe("Milk on the record", () => {
  it("carries the record's Milk liters and price per liter onto its row", async () => {
    const data = await getDailyRecordsData("c1");
    const carla = data.dailyRecords.find((r) => r.userId === "u1")!;
    expect(carla.milkLiters).toBe(30);
    expect(carla.milkUnitCost).toBe(7);
  });

});

describe("Purchase cost on the record", () => {
  it("carries each record's snapshotted Queso / Yogurt purchase cost, null when it has none", async () => {
    prismaMock.dailyWorkRecord.findMany.mockResolvedValue([
      { ...MOCK_WORK_RECORDS[0], quesoPurchaseCost: 6.5, yogurtPurchaseCost: 24 },
      { ...MOCK_WORK_RECORDS[1], quesoPurchaseCost: null, yogurtPurchaseCost: null },
    ]);

    const data = await getDailyRecordsData("c1");
    const costsByUser = Object.fromEntries(data.dailyRecords.map((r) => [r.userId, r.purchaseCosts]));
    expect(costsByUser).toEqual({ u1: { QUESO: 6.5, YOGURT: 24 }, u2: { QUESO: null, YOGURT: null } });
  });

  it("toSellerView drops the purchase costs and margins, keeping whether they won or lost", () => {
    const rows = recordsVisibleTo(
      buildDailyRecords([
        record({ id: "a", userId: "u1", purchaseCost: 6, totalSold: 200 }),
        record({ id: "b", userId: "u2", purchaseCost: 6, totalSold: 100 }),
      ]),
      "u2",
      false,
    );
    expect(rows[0].lossMargin).not.toBeNull();
    const [view] = toSellerView(rows);
    expect("purchaseCosts" in view).toBe(false);
    expect(view.winnerMargin).toBeNull();
    expect(view.lossMargin).toBeNull();
    expect(view.isDailyLoser).toBe(true);
    const { purchaseCosts, winnerMargin, lossMargin } = rows[0];
    expect({ ...view, purchaseCosts, winnerMargin, lossMargin }).toEqual(rows[0]);
  });
});
