import { OBJECT_ID } from "@/lib/validation";
import { paidSellerPay, pendingSellerPay, totalSellerPay } from "@/lib/money/seller-pay";
import { recordsVisibleTo, toSellerView } from "@/lib/seller-view";
import type { SellerPayTotals } from "@/components/layout/SellerPayBar";
import type { DailyRecordRow } from "@/types/daily-records";

// The dashboard's "Trabajador" filter (admins): Prisma-free, so the client can use it too.

export const WORKER_FILTER_PARAM = "trabajador";

export interface WorkerOption {
  id: string;
  name: string;
}

// Everyone the admin can pick: the company's active users plus anyone (also a
// deactivated user) who has a record, so past work can still be checked. Sorted by name.
export function workerFilterOptions(
  records: { userId: string; userName: string }[],
  activeUsers: WorkerOption[],
): WorkerOption[] {
  const byId = new Map<string, WorkerOption>();
  for (const user of activeUsers) byId.set(user.id, user);
  for (const record of records) {
    if (!byId.has(record.userId)) byId.set(record.userId, { id: record.userId, name: record.userName });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// The worker the URL asks for, or null ("Todos"): a malformed id, or one that isn't
// among the company's options (another company's user, unknown), falls back to null.
export function resolveWorkerFilter(param: string | string[] | undefined, options: WorkerOption[]): WorkerOption | null {
  if (typeof param !== "string" || !OBJECT_ID.test(param)) return null;
  return options.find((option) => option.id === param) ?? null;
}

export interface WorkerView {
  records: DailyRecordRow[];
  pay: SellerPayTotals;
}

// One worker's panel built from the admin's rows, exactly as that worker gets it when
// signed in: only their rows, in the seller view, and their pay totals.
export function workerView(rows: DailyRecordRow[], workerId: string): WorkerView {
  const own = recordsVisibleTo(rows, workerId, false);
  return {
    records: toSellerView(own),
    pay: {
      earned: totalSellerPay(own, workerId),
      paid: paidSellerPay(own, workerId),
      pending: pendingSellerPay(own, workerId),
    },
  };
}
