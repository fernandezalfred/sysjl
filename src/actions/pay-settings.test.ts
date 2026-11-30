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

import { setCompanyPayWorkers } from "@/actions/pay-settings";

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
