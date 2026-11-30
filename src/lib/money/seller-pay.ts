// A seller's pay for one day's Sale Record, from its Total venta (Bs). Display-only:
// it's shown subtracted from Neto under the seller's name, but no stored or
// other computed figure (day totals, charts) changes because of it.
export const SELLER_BASE_PAY = 150;
export const SELLER_BASE_PAY_THRESHOLD = 2500;
export const SELLER_HIGH_TIER_THRESHOLD = 3000;
export const SELLER_PAY_STEP_SALES = 100;
export const SELLER_PAY_STEP_AMOUNT = 10;
export const SELLER_HIGH_TIER_STEP_AMOUNT = 20;

// Up to 2500 sales: 150. Each 100 over 2500 adds 10 up to 3000, and 20 past 3000.
// The amount over 2500 is first rounded to the nearest 100, a remainder of 50 or
// more counting as another 100 (2549 → 150, 2550 → 160, 3049 → 200, 3050 → 220).
export function sellerPay(totalSold: number): number {
  const excess = Math.max(0, totalSold - SELLER_BASE_PAY_THRESHOLD);
  const steps = Math.round(excess / SELLER_PAY_STEP_SALES);
  const lowTierMax = (SELLER_HIGH_TIER_THRESHOLD - SELLER_BASE_PAY_THRESHOLD) / SELLER_PAY_STEP_SALES;
  const lowSteps = Math.min(steps, lowTierMax);
  const highSteps = steps - lowSteps;
  return SELLER_BASE_PAY + lowSteps * SELLER_PAY_STEP_AMOUNT + highSteps * SELLER_HIGH_TIER_STEP_AMOUNT;
}

// A sale record as far as pay goes. payEnabled is false only on records created while
// the company had worker pay off (owner-run); missing means paid.
export interface PayableRecord {
  totalSold: number;
  payEnabled?: boolean | null;
}

export function hasPay(record: { payEnabled?: boolean | null }): boolean {
  return record.payEnabled !== false;
}

// The record's Pago: sellerPay of its Total venta, or 0 on a day with no pay.
export function recordPay(record: PayableRecord): number {
  return hasPay(record) ? sellerPay(record.totalSold) : 0;
}

// Neto minus the seller's pay for the same record, as written under the
// seller's name ("1.368 − 180 = 1.188").
export function netProfitAfterPay(netProfit: number, record: PayableRecord): number {
  return netProfit - recordPay(record);
}

export interface PayTotal {
  amount: number;
  days: number;
}

interface SellerPayRecord extends PayableRecord {
  userId: string;
  payPaid: boolean;
}

// A seller's pay over every day they worked, paid or not (days with no pay left out).
export function totalSellerPay(records: Omit<SellerPayRecord, "payPaid">[], userId: string): PayTotal {
  const own = records.filter((r) => r.userId === userId && hasPay(r));
  return {
    amount: own.reduce((sum, r) => sum + sellerPay(r.totalSold), 0),
    days: own.length,
  };
}

// A seller's pay still owed: the sum of Pago over their records the admin hasn't
// marked as paid yet.
export function pendingSellerPay(
  records: SellerPayRecord[],
  userId: string,
): PayTotal {
  const unpaid = records.filter((r) => r.userId === userId && hasPay(r) && !r.payPaid);
  return {
    amount: unpaid.reduce((sum, r) => sum + sellerPay(r.totalSold), 0),
    days: unpaid.length,
  };
}

// A seller's pay already collected: the sum of Pago over their records the admin
// marked as paid.
export function paidSellerPay(
  records: SellerPayRecord[],
  userId: string,
): PayTotal {
  const paid = records.filter((r) => r.userId === userId && hasPay(r) && r.payPaid);
  return {
    amount: paid.reduce((sum, r) => sum + sellerPay(r.totalSold), 0),
    days: paid.length,
  };
}

export interface SellerPending extends PayTotal {
  userId: string;
  userName: string;
  // The seller's most recent payment (a "Pagar todo" or a single day), which can be undone.
  lastPayment: PayTotal | null;
}

interface PendingInput extends SellerPayRecord {
  userName: string;
  payPaidAt?: Date | null;
}

// Every seller with records and what each is still owed (unpaid Pago), most owed first;
// sellers with nothing pending stay in the list with 0, last.
export function pendingPayBySeller(records: PendingInput[]): SellerPending[] {
  const bySeller = new Map<string, SellerPending>();
  const lastPaidTime = new Map<string, number>();
  for (const r of records) {
    const entry = bySeller.get(r.userId) ?? { userId: r.userId, userName: r.userName, amount: 0, days: 0, lastPayment: null };
    bySeller.set(r.userId, entry);
    if (!hasPay(r)) continue;
    if (!r.payPaid) {
      entry.amount += sellerPay(r.totalSold);
      entry.days += 1;
      continue;
    }
    if (!r.payPaidAt) continue;
    // Days paid together share one payPaidAt: only the newest one counts.
    const time = r.payPaidAt.getTime();
    const last = lastPaidTime.get(r.userId) ?? 0;
    if (time < last) continue;
    if (time > last || !entry.lastPayment) {
      lastPaidTime.set(r.userId, time);
      entry.lastPayment = { amount: 0, days: 0 };
    }
    entry.lastPayment.amount += sellerPay(r.totalSold);
    entry.lastPayment.days += 1;
  }
  return [...bySeller.values()].sort((a, b) => b.amount - a.amount || a.userName.localeCompare(b.userName));
}

// The pay rules as shown on Mi cuenta (admins), read from the same constants as
// sellerPay so the page can't drift from what's actually paid.
export interface SellerPayRules {
  basePay: number;
  baseThreshold: number;
  highThreshold: number;
  stepSales: number;
  stepAmount: number;
  highStepAmount: number;
}

export const SELLER_PAY_RULES: SellerPayRules = {
  basePay: SELLER_BASE_PAY,
  baseThreshold: SELLER_BASE_PAY_THRESHOLD,
  highThreshold: SELLER_HIGH_TIER_THRESHOLD,
  stepSales: SELLER_PAY_STEP_SALES,
  stepAmount: SELLER_PAY_STEP_AMOUNT,
  highStepAmount: SELLER_HIGH_TIER_STEP_AMOUNT,
};

// Sample Total venta figures around each threshold and rounding edge.
export const SELLER_PAY_EXAMPLE_SALES = [2000, 2549, 2550, 3000, 3500] as const;

export interface SellerPayExample {
  totalSold: number;
  pay: number;
}

export function sellerPayExamples(sales: readonly number[] = SELLER_PAY_EXAMPLE_SALES): SellerPayExample[] {
  return sales.map((totalSold) => ({ totalSold, pay: sellerPay(totalSold) }));
}
