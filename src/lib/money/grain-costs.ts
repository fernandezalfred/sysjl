import { prisma } from "@/lib/prisma";
import { resolveGrainCosts, type GrainCostMap } from "@/lib/grain-costs";
import type { GrainProduct } from "@/types/admin";

const GRAINS: GrainProduct[] = ["MAIZ_CASCARA", "MAIZ_PELADO", "HABA"];

// The company's current cost per quartilla of each grain (see resolveGrainCosts).
export async function getGrainCosts(companyId: string): Promise<GrainCostMap> {
  const [company, ...last] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId }, select: { grainCosts: true } }),
    ...GRAINS.map((product) =>
      prisma.stockPurchase.findFirst({
        where: { companyId, product },
        orderBy: { createdAt: "desc" },
        select: { unitCost: true },
      }),
    ),
  ]);
  const lastCosts = Object.fromEntries(
    GRAINS.map((product, i) => [product, last[i]?.unitCost ?? null]),
  ) as GrainCostMap;
  return resolveGrainCosts(company?.grainCosts, lastCosts);
}
