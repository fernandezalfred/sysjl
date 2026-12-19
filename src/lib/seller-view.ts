import type { DailyRecordRow } from "@/types/daily-records";

// Prisma-free, so the dashboard can build a worker's view in the browser too.

// The Sale Records rows a signed-in viewer may see: admins every row, a seller only
// their own, no user id none.
export function recordsVisibleTo<T extends { userId: string }>(rows: T[], userId: string | null, isAdmin: boolean): T[] {
  if (isAdmin) return rows;
  if (!userId) return [];
  return rows.filter((row) => row.userId === userId);
}

// A seller's own rows as they may reach the browser: without the snapshotted Queso /
// Yogurt purchase costs (cost data; a seller's Neto isn't computed in the browser) and
// without the winner's and loser's margins (admin only; they'd reveal other sellers'
// totals). Whether they won or lost the day stays.
export function toSellerView(rows: DailyRecordRow[]): DailyRecordRow[] {
  return rows.map((row) => {
    const view = { ...row, winnerMargin: null, lossMargin: null };
    delete view.purchaseCosts;
    return view;
  });
}
