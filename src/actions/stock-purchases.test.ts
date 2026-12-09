import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, prismaMock, revalidatePathMock, getGrainCostsMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  getGrainCostsMock: vi.fn(),
  prismaMock: {
    stockPurchase: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      createMany: vi.fn(),
      count: vi.fn(),
      deleteMany: vi.fn(),
    },
    company: { update: vi.fn() },
    $transaction: vi.fn(),
  },
  revalidatePathMock: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("@/lib/money/grain-costs", () => ({ getGrainCosts: getGrainCostsMock }));

import {
  createGrainPurchases,
  deleteGrainDay,
  repeatLastDayPurchases,
  setGrainCosts,
  updateGrainDay,
} from "@/actions/stock-purchases";

const ADMIN_SESSION = { user: { id: "ad0000000000000000000001", role: "ADMIN", companyId: "c1", permissions: ["FINANCE", "USERS", "GRAINS", "PRICES"] } };
const VEHICLE_SESSION = { user: { id: "aa0000000000000000000001", role: "VEHICLE_USER", companyId: "c1", permissions: [] } };

function formData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

const VALID_FIELDS = { vehicles: "1", HABA: "50" };
const COSTS = { MAIZ_CASCARA: 30, MAIZ_PELADO: 25, HABA: 6.5 };

beforeEach(() => {
  vi.clearAllMocks();
  getGrainCostsMock.mockResolvedValue(COSTS);
});

describe("createGrainPurchases", () => {
  const createdById = "ad0000000000000000000001";

  it("rejects a non-admin session without touching the database", async () => {
    authMock.mockResolvedValue(VEHICLE_SESSION);
    const result = await createGrainPurchases({ success: false }, formData(VALID_FIELDS));
    expect(result).toEqual({ success: false, error: "Admin access required." });
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });

  it.each(["-1", "abc"])("rejects a quantity of %s", async (quantity) => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await createGrainPurchases({ success: false }, formData({ ...VALID_FIELDS, HABA: quantity }));
    expect(result.success).toBe(false);
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });

  it("asks for at least one grain", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await createGrainPurchases(
      { success: false },
      formData({ vehicles: "1", MAIZ_CASCARA: "", MAIZ_PELADO: " ", HABA: "" }),
    );
    expect(result).toEqual({ success: false, error: "Enter the quantity of at least one grain." });
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });

  it("refuses a grain with no price yet", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    getGrainCostsMock.mockResolvedValue({ ...COSTS, HABA: null });
    const result = await createGrainPurchases({ success: false }, formData(VALID_FIELDS));
    expect(result).toEqual({ success: false, error: "Set this grain's price first." });
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });

  it("saves the three grains at once at the company's prices, ignoring a cost sent by the browser", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await createGrainPurchases(
      { success: false },
      formData({ vehicles: "2", MAIZ_CASCARA: "4.879", MAIZ_PELADO: "2.439", HABA: "0.813", unitCost: "999" }),
    );
    expect(result).toEqual({ success: true });
    expect(getGrainCostsMock).toHaveBeenCalledWith("c1");
    const createdAt = expect.any(Date);
    expect(prismaMock.stockPurchase.createMany).toHaveBeenCalledWith({
      data: [
        { product: "MAIZ_CASCARA", quantity: 4.879, unitCost: 30, vehicles: 2, createdAt, companyId: "c1", createdById },
        { product: "MAIZ_PELADO", quantity: 2.439, unitCost: 25, vehicles: 2, createdAt, companyId: "c1", createdById },
        { product: "HABA", quantity: 0.813, unitCost: 6.5, vehicles: 2, createdAt, companyId: "c1", createdById },
      ],
    });
    // The grains of one registration share one instant, so the day counts V2 once.
    const rows = prismaMock.stockPurchase.createMany.mock.calls[0][0].data;
    expect(new Set(rows.map((row: { createdAt: Date }) => row.createdAt.getTime())).size).toBe(1);
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/grains");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");
  });

  it("skips a grain left at 0", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await createGrainPurchases({ success: false }, formData({ vehicles: "1", MAIZ_CASCARA: "5", HABA: "0" }));
    expect(result).toEqual({ success: true });
    expect(prismaMock.stockPurchase.createMany.mock.calls[0][0].data.map((row: { product: string }) => row.product)).toEqual([
      "MAIZ_CASCARA",
    ]);
  });

  it("asks for a grain when every quantity is 0", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await createGrainPurchases({ success: false }, formData({ vehicles: "1", MAIZ_CASCARA: "0", HABA: "0" }));
    expect(result).toEqual({ success: false, error: "Enter the quantity of at least one grain." });
  });

  it("skips a cleared grain and doesn't need its price", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    getGrainCostsMock.mockResolvedValue({ ...COSTS, HABA: null });
    const result = await createGrainPurchases({ success: false }, formData({ vehicles: "1", MAIZ_PELADO: "3", HABA: "" }));
    expect(result).toEqual({ success: true });
    expect(prismaMock.stockPurchase.createMany).toHaveBeenCalledWith({
      data: [
        { product: "MAIZ_PELADO", quantity: 3, unitCost: 25, vehicles: 1, createdAt: expect.any(Date), companyId: "c1", createdById },
      ],
    });
  });

  it.each(["0", "11", "1.5", ""])("rejects %j vehicles", async (vehicles) => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await createGrainPurchases({ success: false }, formData({ ...VALID_FIELDS, vehicles }));
    expect(result).toEqual({ success: false, error: "Choose between 1 and 10 vehicles." });
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });
});

describe("repeatLastDayPurchases", () => {
  // 2026-11-06 10:00 in Bolivia.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-06T14:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const LAST_DAY_GRAINS = [
    { product: "MAIZ_PELADO", quantity: 4, unitCost: 26.25, vehicles: 2, createdAt: new Date("2026-11-06T00:17:03Z") },
    { product: "MAIZ_CASCARA", quantity: 10, unitCost: 30.62, vehicles: 2, createdAt: new Date("2026-11-06T00:17:03Z") },
    { product: "HABA", quantity: 1, unitCost: 45, vehicles: null, createdAt: new Date("2026-11-06T00:20:00Z") },
  ];

  it("rejects a non-admin session without touching the database", async () => {
    authMock.mockResolvedValue(VEHICLE_SESSION);
    expect(await repeatLastDayPurchases()).toEqual({ success: false, error: "notAuthorized" });
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });

  it("copies every grain item of the last day at the grains' current prices", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    getGrainCostsMock.mockResolvedValue({ MAIZ_CASCARA: 31, MAIZ_PELADO: null, HABA: 45 });
    const grains = LAST_DAY_GRAINS;
    prismaMock.stockPurchase.findFirst.mockResolvedValue({ createdAt: grains[1].createdAt });
    prismaMock.stockPurchase.findMany.mockResolvedValue(grains);

    expect(await repeatLastDayPurchases()).toEqual({ success: true, count: 3 });
    expect(prismaMock.stockPurchase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ companyId: "c1", product: { in: ["MAIZ_PELADO", "MAIZ_CASCARA", "HABA"] } }),
      }),
    );
    expect(prismaMock.stockPurchase.createMany).toHaveBeenCalledWith({
      data: [
        { product: "MAIZ_PELADO", quantity: 4, unitCost: 26.25, vehicles: 2, createdAt: expect.any(Date), companyId: "c1", createdById: "ad0000000000000000000001" },
        { product: "MAIZ_CASCARA", quantity: 10, unitCost: 31, vehicles: 2, createdAt: expect.any(Date), companyId: "c1", createdById: "ad0000000000000000000001" },
        { product: "HABA", quantity: 1, unitCost: 45, vehicles: null, createdAt: expect.any(Date), companyId: "c1", createdById: "ad0000000000000000000001" },
      ],
    });
    // Each copied registration keeps its grains together (one instant per registration).
    const copied = prismaMock.stockPurchase.createMany.mock.calls[0][0].data.map((row: { createdAt: Date }) => row.createdAt.getTime());
    expect(copied[0]).toBe(copied[1]);
    expect(copied[2]).not.toBe(copied[0]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/grains");
    expect(revalidatePathMock).toHaveBeenCalledWith("/dashboard");
  });

  it("refuses when today already has purchases", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const today = [{ ...LAST_DAY_GRAINS[0], createdAt: new Date("2026-11-06T13:00:00Z") }];
    prismaMock.stockPurchase.findFirst.mockResolvedValue({ createdAt: today[0].createdAt });
    prismaMock.stockPurchase.findMany.mockResolvedValue(today);

    expect(await repeatLastDayPurchases()).toEqual({ success: false, error: "alreadyToday" });
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });

  it("refuses when there are no purchases yet", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.findFirst.mockResolvedValue(null);

    expect(await repeatLastDayPurchases()).toEqual({ success: false, error: "nothingToCopy" });
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
  });
});

describe("setGrainCosts", () => {
  const PRICES = { MAIZ_CASCARA: "30.62", MAIZ_PELADO: "26.25", HABA: "45" };

  it("rejects a non-admin session without touching the database", async () => {
    authMock.mockResolvedValue(VEHICLE_SESSION);
    const result = await setGrainCosts({ success: false }, formData(PRICES));
    expect(result).toEqual({ success: false, error: "Admin access required." });
    expect(prismaMock.company.update).not.toHaveBeenCalled();
  });

  it.each([["-1"], [""], ["abc"]])("rejects a price of %j", async (price) => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await setGrainCosts({ success: false }, formData({ ...PRICES, HABA: price }));
    expect(result.success).toBe(false);
    expect(prismaMock.company.update).not.toHaveBeenCalled();
  });

  it("saves the three prices on the admin's own company", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    const result = await setGrainCosts({ success: false }, formData(PRICES));
    expect(result).toEqual({ success: true });
    expect(prismaMock.company.update).toHaveBeenCalledWith({
      where: { id: "c1" },
      data: { grainCosts: { maizCascara: 30.62, maizPelado: 26.25, haba: 45 } },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/grains");
  });
});

describe("updateGrainDay", () => {
  // 2026-12-09 10:00 in Bolivia.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T14:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const DAY_ROWS = [
    { id: "a", product: "MAIZ_CASCARA", quantity: 4, unitCost: 30, createdAt: new Date("2026-12-08T13:00:00Z") },
    { id: "b", product: "MAIZ_CASCARA", quantity: 6, unitCost: 32, createdAt: new Date("2026-12-08T13:00:00Z") },
    { id: "c", product: "MAIZ_PELADO", quantity: 2, unitCost: 25, createdAt: new Date("2026-12-08T13:00:00Z") },
  ];
  const FIELDS = { day: "2026-12-08", date: "2026-12-08", vehicles: "2", MAIZ_CASCARA: "8", MAIZ_PELADO: "", HABA: "1" };

  it("rejects a non-admin session without touching the database", async () => {
    authMock.mockResolvedValue(VEHICLE_SESSION);
    expect(await updateGrainDay({ success: false }, formData(FIELDS))).toEqual({ success: false, error: "Admin access required." });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("refuses a future date and a day with nothing left", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    expect(await updateGrainDay({ success: false }, formData({ ...FIELDS, date: "2026-12-10" }))).toEqual({
      success: false,
      error: "Date can't be in the future.",
    });
    expect(
      await updateGrainDay({ success: false }, formData({ ...FIELDS, MAIZ_CASCARA: "0", HABA: "" })),
    ).toEqual({ success: false, error: "Enter the quantity of at least one grain." });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("treats a day without purchases (or another company's) as not found", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.findMany.mockResolvedValue([]);
    expect(await updateGrainDay({ success: false }, formData(FIELDS))).toEqual({
      success: false,
      error: "Stock purchase not found.",
    });
    expect(prismaMock.stockPurchase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          companyId: "c1",
          product: { in: ["MAIZ_CASCARA", "MAIZ_PELADO", "HABA"] },
          createdAt: { gte: new Date("2026-12-08T04:00:00Z"), lt: new Date("2026-12-09T04:00:00Z") },
        },
      }),
    );
  });

  it("refuses to move the day onto a day that already has grains", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.findMany.mockResolvedValue(DAY_ROWS);
    prismaMock.stockPurchase.count.mockResolvedValue(2);
    expect(await updateGrainDay({ success: false }, formData({ ...FIELDS, date: "2026-12-07" }))).toEqual({
      success: false,
      error: "That day already has grain purchases.",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("leaves one purchase per grain, removes cleared grains and adds new ones, all as one registration", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.findMany.mockResolvedValue(DAY_ROWS);
    prismaMock.stockPurchase.count.mockResolvedValue(0);
    getGrainCostsMock.mockResolvedValue({ MAIZ_CASCARA: 40, MAIZ_PELADO: 40, HABA: 45 });

    const result = await updateGrainDay({ success: false }, formData({ ...FIELDS, date: "2026-12-07" }));

    expect(result).toEqual({ success: true });
    const createdAt = new Date("2026-12-07T13:00:00Z");
    expect(prismaMock.stockPurchase.update).toHaveBeenCalledWith({
      where: { id: "a" },
      data: { quantity: 8, unitCost: 31.2, vehicles: 2, createdAt },
    });
    expect(prismaMock.stockPurchase.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["b", "c"] }, companyId: "c1" } });
    expect(prismaMock.stockPurchase.createMany).toHaveBeenCalledWith({
      data: [
        { product: "HABA", quantity: 1, unitCost: 45, vehicles: 2, createdAt, companyId: "c1", createdById: "ad0000000000000000000001" },
      ],
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/grains");
  });

  it("only changes quantities when no grain is added or removed (no empty createMany/deleteMany)", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.findMany.mockResolvedValue([DAY_ROWS[0], DAY_ROWS[2]]);

    const result = await updateGrainDay(
      { success: false },
      formData({ ...FIELDS, MAIZ_CASCARA: "5", MAIZ_PELADO: "3", HABA: "" }),
    );

    expect(result).toEqual({ success: true });
    expect(prismaMock.stockPurchase.update).toHaveBeenCalledTimes(2);
    expect(prismaMock.stockPurchase.createMany).not.toHaveBeenCalled();
    expect(prismaMock.stockPurchase.deleteMany).not.toHaveBeenCalled();
  });

  it("refuses to add a grain that has no price", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.findMany.mockResolvedValue(DAY_ROWS);
    getGrainCostsMock.mockResolvedValue({ MAIZ_CASCARA: 40, MAIZ_PELADO: 40, HABA: null });
    expect(await updateGrainDay({ success: false }, formData(FIELDS))).toEqual({
      success: false,
      error: "Set this grain's price first.",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});

describe("deleteGrainDay", () => {
  it("rejects a non-admin session and an invalid day", async () => {
    authMock.mockResolvedValue(VEHICLE_SESSION);
    expect(await deleteGrainDay("2026-12-08")).toEqual({ success: false, error: "Admin access required." });
    authMock.mockResolvedValue(ADMIN_SESSION);
    expect(await deleteGrainDay("not-a-day")).toEqual({ success: false, error: "Stock purchase not found." });
    expect(prismaMock.stockPurchase.deleteMany).not.toHaveBeenCalled();
  });

  it("deletes every grain purchase of the day in the admin's company", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.deleteMany.mockResolvedValue({ count: 3 });
    expect(await deleteGrainDay("2026-12-08")).toEqual({ success: true });
    expect(prismaMock.stockPurchase.deleteMany).toHaveBeenCalledWith({
      where: {
        companyId: "c1",
        product: { in: ["MAIZ_CASCARA", "MAIZ_PELADO", "HABA"] },
        createdAt: { gte: new Date("2026-12-08T04:00:00Z"), lt: new Date("2026-12-09T04:00:00Z") },
      },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/grains");
  });

  it("answers not found when the day has no purchases", async () => {
    authMock.mockResolvedValue(ADMIN_SESSION);
    prismaMock.stockPurchase.deleteMany.mockResolvedValue({ count: 0 });
    expect(await deleteGrainDay("2026-12-08")).toEqual({ success: false, error: "Stock purchase not found." });
  });
});
