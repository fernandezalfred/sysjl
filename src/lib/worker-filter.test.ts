import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { buildDailyRecords } from "@/lib/daily-records";
import { resolveWorkerFilter, workerFilterOptions, workerView } from "@/lib/worker-filter";
import type { SaleRecord } from "@/types/daily-records";

const ANA = "aaaaaaaaaaaaaaaaaaaaaaaa";
const BETO = "bbbbbbbbbbbbbbbbbbbbbbbb";
const CIRO = "cccccccccccccccccccccccc";

describe("workerFilterOptions", () => {
  it("lists active users and users with records once, sorted by name", () => {
    const options = workerFilterOptions(
      [
        { userId: CIRO, userName: "Ciro" },
        { userId: ANA, userName: "Ana" },
        { userId: CIRO, userName: "Ciro" },
      ],
      [
        { id: BETO, name: "Beto" },
        { id: ANA, name: "Ana" },
      ],
    );
    expect(options).toEqual([
      { id: ANA, name: "Ana" },
      { id: BETO, name: "Beto" },
      { id: CIRO, name: "Ciro" },
    ]);
  });

  it("is empty with no users and no records", () => {
    expect(workerFilterOptions([], [])).toEqual([]);
  });
});

describe("resolveWorkerFilter", () => {
  const options = [
    { id: ANA, name: "Ana" },
    { id: BETO, name: "Beto" },
  ];

  it("returns the picked worker", () => {
    expect(resolveWorkerFilter(BETO, options)).toEqual({ id: BETO, name: "Beto" });
  });

  it("falls back to everyone for a missing, repeated or malformed param", () => {
    expect(resolveWorkerFilter(undefined, options)).toBeNull();
    expect(resolveWorkerFilter([ANA, BETO], options)).toBeNull();
    expect(resolveWorkerFilter("not-an-id", options)).toBeNull();
    expect(resolveWorkerFilter("", options)).toBeNull();
  });

  it("falls back to everyone for a user who isn't among the company's options", () => {
    expect(resolveWorkerFilter(CIRO, options)).toBeNull();
  });
});

const record = (overrides: Partial<SaleRecord>): SaleRecord => ({
  id: "r1",
  workRecordId: "wr1",
  payPaid: false,
  payEnabled: true,
  payRules: null,
  payBonus: 0,
  totalSold: 2000,
  createdAt: "2026-10-27T10:00:00.000Z",
  date: "2026-10-27",
  userId: ANA,
  userName: "Ana",
  product: "QUESO",
  unitPrice: 9,
  quantityTaken: 10,
  quantityRemaining: 2,
  purchaseCost: 6,
  milkLiters: 0,
  milkUnitCost: 0,
  ...overrides,
});

describe("workerView", () => {
  const rows = buildDailyRecords([
    record({ id: "a1", workRecordId: "w1", userId: ANA, totalSold: 3000, payPaid: true }),
    record({ id: "b1", workRecordId: "w2", userId: BETO, userName: "Beto", totalSold: 2000 }),
    record({ id: "a2", workRecordId: "w3", userId: ANA, date: "2026-10-28", createdAt: "2026-10-28T10:00:00.000Z", totalSold: 2000 }),
    record({ id: "a3", workRecordId: "w4", userId: ANA, date: "2026-10-29", createdAt: "2026-10-29T10:00:00.000Z", payEnabled: false }),
  ]);

  it("keeps only the worker's rows, in the seller view, winner/loser worked out against everyone", () => {
    const view = workerView(rows, BETO);
    expect(view.records.map((r) => r.userId)).toEqual([BETO]);
    const [beto] = view.records;
    expect(beto.isDailyLoser).toBe(true);
    expect(beto.lossMargin).toBeNull();
    expect(beto.winnerMargin).toBeNull();
    expect("purchaseCosts" in beto).toBe(false);
  });

  it("adds up the worker's pay: collected, still owed and earned, leaving out days without pay", () => {
    const { pay } = workerView(rows, ANA);
    expect(pay.paid).toEqual({ amount: 200, days: 1 });
    expect(pay.pending).toEqual({ amount: 150, days: 1 });
    expect(pay.earned).toEqual({ amount: 350, days: 2 });
  });

  it("is empty for a worker with no rows", () => {
    const view = workerView(rows, CIRO);
    expect(view.records).toEqual([]);
    expect(view.pay.earned).toEqual({ amount: 0, days: 0 });
  });
});
