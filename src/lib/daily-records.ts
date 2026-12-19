import { prisma } from "@/lib/prisma";
import type {
  DailyRecordRow,
  DailyRecordsData,
  ProductBreakdown,
  SaleRecord,
} from "@/types/daily-records";

const EMPTY_BREAKDOWN: ProductBreakdown = { taken: 0, remaining: 0, sold: 0, revenue: 0, remainingValue: 0 };

type PartialDailyRecordRow = Omit<
  DailyRecordRow,
  "milkMoteRevenue" | "totalRevenue" | "isDailyWinner" | "isDailyLoser" | "winnerMargin" | "lossMargin"
>;

type RevenueRow = Omit<DailyRecordRow, "isDailyWinner" | "isDailyLoser" | "winnerMargin" | "lossMargin">;

function productBreakdown(record: SaleRecord): ProductBreakdown {
  const sold = record.quantityTaken - record.quantityRemaining;
  return {
    taken: record.quantityTaken,
    remaining: record.quantityRemaining,
    sold,
    revenue: sold * record.unitPrice,
    remainingValue: record.quantityRemaining * record.unitPrice,
  };
}

// One row per user per day: their Queso and Yogurt records merged.
function mergeProductRecords(records: SaleRecord[]): PartialDailyRecordRow[] {
  const rowMap = new Map<string, PartialDailyRecordRow>();

  for (const record of records) {
    const key = `${record.date}|${record.userId}`;
    const breakdown = productBreakdown(record);
    const field = record.product === "QUESO" ? "queso" : "yogurt";

    const existing = rowMap.get(key);
    if (existing) {
      existing[field] = breakdown;
      existing.purchaseCosts = { ...existing.purchaseCosts, [record.product]: record.purchaseCost ?? null };
      continue;
    }

    rowMap.set(key, {
      id: key,
      workRecordId: record.workRecordId,
      totalSold: record.totalSold,
      payPaid: record.payPaid,
      payEnabled: record.payEnabled,
      payRules: record.payRules,
      payBonus: record.payBonus,
      createdAt: record.createdAt,
      date: record.date,
      userId: record.userId,
      userName: record.userName,
      milkLiters: record.milkLiters,
      milkUnitCost: record.milkUnitCost,
      purchaseCosts: { [record.product]: record.purchaseCost ?? null },
      queso: field === "queso" ? breakdown : EMPTY_BREAKDOWN,
      yogurt: field === "yogurt" ? breakdown : EMPTY_BREAKDOWN,
    });
  }

  return Array.from(rowMap.values());
}

function withRevenue(row: PartialDailyRecordRow): RevenueRow {
  // Milk + Mote have no dedicated taken/sold inputs; their combined revenue is
  // the remainder of the user-entered totalSold after Queso's and Yogurt's
  // own quantity-based revenue is accounted for.
  const milkMoteRevenue = row.totalSold - row.queso.revenue - row.yogurt.revenue;
  const totalRevenue =
    row.queso.revenue +
    row.queso.remainingValue +
    row.yogurt.revenue +
    row.yogurt.remainingValue +
    milkMoteRevenue;

  return { ...row, milkMoteRevenue, totalRevenue };
}

interface DayStanding {
  count: number;
  max: number;
  // The best totalRevenue below the day's highest; undefined when there is no
  // competitor to compare against (a single record that day, or every record tied).
  runnerUp?: number;
}

// The day's winner is whoever has the highest totalRevenue ("value": sold revenue
// plus the Bs value of unsold/"left" Queso and Yogurt stock). Ties share the win.
// Determined per date, independently of other days.
function dayStandings(rows: RevenueRow[]): Map<string, DayStanding> {
  const byDate = new Map<string, DayStanding>();
  for (const row of rows) {
    const day = byDate.get(row.date);
    if (!day) byDate.set(row.date, { count: 1, max: row.totalRevenue });
    else {
      day.count += 1;
      day.max = Math.max(day.max, row.totalRevenue);
    }
  }
  for (const row of rows) {
    const day = byDate.get(row.date)!;
    if (row.totalRevenue < day.max && (day.runnerUp === undefined || row.totalRevenue > day.runnerUp)) {
      day.runnerUp = row.totalRevenue;
    }
  }
  return byDate;
}

export function buildDailyRecords(records: SaleRecord[]): DailyRecordRow[] {
  const revenueRows = mergeProductRecords(records).map(withRevenue);
  const standings = dayStandings(revenueRows);

  const rows: DailyRecordRow[] = revenueRows.map((row) => {
    const { count, max, runnerUp } = standings.get(row.date)!;
    // A day needs at least two records to have a winner at all — nothing to compare
    // a lone record against, so it is not marked a winner.
    const hasCompetitor = count > 1;
    const isDailyWinner = hasCompetitor && row.totalRevenue === max;
    // A loser is anyone below the day's winner.
    const isDailyLoser = hasCompetitor && !isDailyWinner;
    return {
      ...row,
      isDailyWinner,
      isDailyLoser,
      // How much the winner won by: the gap to the best non-winning record that day.
      winnerMargin: runnerUp === undefined ? null : max - runnerUp,
      // How far behind the winner a loser ended.
      lossMargin: isDailyLoser ? max - row.totalRevenue : null,
    };
  });

  // Newest-created record first, so a record just added always lands on line one.
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Every sale record of one company.
export async function getDailyRecordsData(companyId: string): Promise<DailyRecordsData> {
  const workRecords = await prisma.dailyWorkRecord.findMany({
    where: { companyId },
    include: { user: { select: { name: true } } },
  });

  const records: SaleRecord[] = workRecords.flatMap((r) => {
    const base = {
      date: r.date.toISOString().slice(0, 10),
      userId: r.userId,
      userName: r.user.name,
      totalSold: r.totalSold,
      payPaid: Boolean(r.payPaidAt),
      payEnabled: r.payEnabled !== false,
      payRules: r.payRules ?? null,
      payBonus: r.payBonus ?? 0,
      createdAt: r.createdAt.toISOString(),
      milkLiters: r.milkLiters,
      milkUnitCost: r.milkUnitCost,
    };

    return [
      {
        ...base,
        id: `${r.id}-QUESO`,
        workRecordId: r.id,
        product: "QUESO" as const,
        // The price snapshotted on this record at creation time, not today's price.
        unitPrice: r.quesoSalePrice,
        purchaseCost: r.quesoPurchaseCost,
        quantityTaken: r.quesoTaken,
        quantityRemaining: r.quesoRemaining,
      },
      {
        ...base,
        id: `${r.id}-YOGURT`,
        workRecordId: r.id,
        product: "YOGURT" as const,
        unitPrice: r.yogurtSalePrice,
        purchaseCost: r.yogurtPurchaseCost,
        quantityTaken: r.yogurtTaken,
        quantityRemaining: r.yogurtRemaining,
      },
    ];
  });

  return {
    dailyRecords: buildDailyRecords(records),
    generatedAt: new Date().toISOString(),
  };
}
