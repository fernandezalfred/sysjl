import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMock, prismaMock, revalidatePathMock } = vi.hoisted(() => ({
  authMock: vi.fn(),
  prismaMock: { company: { update: vi.fn() } },
  revalidatePathMock: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: authMock }));
vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { setCompanyPayRules, setCompanyPayWorkers } from "@/actions/pay-settings";

const COMPANY = "cc0000000000000000000001";
const SELLER_SESSION = { user: { id: "aa0000000000000000000001", role: "VEHICLE_USER", companyId: COMPANY, permissions: [] } };
const ADMIN_SESSION = { user: { id: "ad0000000000000000000001", role: "ADMIN", companyId: COMPANY, permissions: [] } };

beforeEach(() => {
  vi.clearAllMocks();
  authMock.mockResolvedValue(ADMIN_SESSION);
});

describe("setCompanyPayWorkers", () => {
  it("rejects a seller without touching the database", async () => {
    authMock.mockResolvedValue(SELLER_SESSION);
    expect(await setCompanyPayWorkers(false)).toEqual({ success: false, error: "Admin access required." });
    expect(prismaMock.company.update).not.toHaveBeenCalled();
  });

  it("rejects a value that isn't a boolean", async () => {
    expect(await setCompanyPayWorkers("false" as unknown as boolean)).toEqual({ success: false, error: "Invalid input." });
    expect(prismaMock.company.update).not.toHaveBeenCalled();
  });

  it("turns pay off for the admin's own company only", async () => {
    expect(await setCompanyPayWorkers(false)).toEqual({ success: true });
    expect(prismaMock.company.update).toHaveBeenCalledWith({ where: { id: COMPANY }, data: { payWorkers: false } });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
  });

  it("turns pay back on", async () => {
    await setCompanyPayWorkers(true);
    expect(prismaMock.company.update).toHaveBeenCalledWith({ where: { id: COMPANY }, data: { payWorkers: true } });
  });
});

describe("setCompanyPayRules", () => {
  const VALID = { basePay: "200", baseThreshold: "2000", highThreshold: "2800", stepSales: "100", stepAmount: "15", highStepAmount: "25" };

  function form(values: Record<string, string>): FormData {
    const fd = new FormData();
    for (const [k, v] of Object.entries(values)) fd.set(k, v);
    return fd;
  }

  it("rejects a seller without touching the database", async () => {
    authMock.mockResolvedValue(SELLER_SESSION);
    expect(await setCompanyPayRules({ success: false }, form(VALID))).toEqual({ success: false, error: "Admin access required." });
    expect(prismaMock.company.update).not.toHaveBeenCalled();
  });

  it("saves the rules on the admin's own company as whole numbers", async () => {
    expect(await setCompanyPayRules({ success: false }, form(VALID))).toEqual({ success: true });
    expect(prismaMock.company.update).toHaveBeenCalledWith({
      where: { id: COMPANY },
      data: { payRules: { basePay: 200, baseThreshold: 2000, highThreshold: 2800, stepSales: 100, stepAmount: 15, highStepAmount: 25 } },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
  });

  it.each([
    [{ basePay: "" }, "Pay values must be whole numbers."],
    [{ basePay: "150.5" }, "Pay values must be whole numbers."],
    [{ basePay: "-1" }, "Base pay must be 0 or more."],
    [{ baseThreshold: "-1" }, "Thresholds must be 0 or more."],
    [{ stepSales: "0" }, "The step must be at least 1."],
    [{ highStepAmount: "-5" }, "Amounts per step must be 0 or more."],
    [{ highThreshold: "1999" }, "The second tier can't start below the base threshold."],
    [{ basePay: "2000000" }, "Pay value is too large."],
  ])("refuses %o", async (change, error) => {
    expect(await setCompanyPayRules({ success: false }, form({ ...VALID, ...change }))).toEqual({ success: false, error });
    expect(prismaMock.company.update).not.toHaveBeenCalled();
  });
});
