// A seller's pay for one day's Sale Record, from its Total venta (Bs). Display-only:
// it's shown subtracted from Neto under the seller's name, but no stored or
// other computed figure (day totals, charts) changes because of it.

// A company's pay rules (whole Bs), editable on Mi cuenta and snapshotted on each new
// sale record. Same shape as the Prisma PayRules type.
export interface SellerPayRules {
  // Pay for a day up to baseThreshold of Total venta.
  basePay: number;
  baseThreshold: number;
  // Where the second tier starts.
  highThreshold: number;
  // Bs of Total venta per step.
  stepSales: number;
  // Bs added per step from baseThreshold to highThreshold, and above highThreshold.
  stepAmount: number;
  highStepAmount: number;
}

// The rules before they were editable: companies and records without their own use these.
export const DEFAULT_PAY_RULES: SellerPayRules = {
  basePay: 150,
  baseThreshold: 2500,
  highThreshold: 3000,
  stepSales: 100,
  stepAmount: 10,
  highStepAmount: 20,
};

// Up to baseThreshold: basePay. Each step over it adds stepAmount up to highThreshold,
// and highStepAmount past it. The amount over baseThreshold is first rounded to the
// nearest step, half a step or more counting as another (defaults: 2549 → 150,
// 2550 → 160, 3049 → 200, 3050 → 220).
export function sellerPay(totalSold: number, rules: SellerPayRules = DEFAULT_PAY_RULES): number {
  const excess = Math.max(0, totalSold - rules.baseThreshold);
  const steps = Math.round(excess / rules.stepSales);
  const lowTierMax = Math.round((rules.highThreshold - rules.baseThreshold) / rules.stepSales);
  const lowSteps = Math.min(steps, lowTierMax);
  const highSteps = steps - lowSteps;
  return rules.basePay + lowSteps * rules.stepAmount + highSteps * rules.highStepAmount;
}

// A sale record as far as pay goes. payEnabled is false only on records created while
// the company had worker pay off (owner-run); missing means paid.
export interface PayableRecord {
  totalSold: number;
  payEnabled?: boolean | null;
  // The rules snapshotted on the record when it was created; missing on older records.
  payRules?: SellerPayRules | null;
  // A bonus the admin added to this day's pay (whole Bs; negative = a discount); missing = none.
  payBonus?: number | null;
}

export function hasPay(record: { payEnabled?: boolean | null }): boolean {
  return record.payEnabled !== false;
}

// The record's bonus (negative = a discount; 0 when none, or on a day with no pay).
export function recordBonus(record: PayableRecord): number {
  return hasPay(record) ? (record.payBonus ?? 0) : 0;
}

// The record's Pago: sellerPay of its Total venta with its own rules plus its bonus
// (never below 0), or 0 on a day with no pay.
export function recordPay(record: PayableRecord): number {
  if (!hasPay(record)) return 0;
  return Math.max(0, sellerPay(record.totalSold, record.payRules ?? DEFAULT_PAY_RULES) + recordBonus(record));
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
    amount: own.reduce((sum, r) => sum + recordPay(r), 0),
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
    amount: unpaid.reduce((sum, r) => sum + recordPay(r), 0),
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
    amount: paid.reduce((sum, r) => sum + recordPay(r), 0),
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
      entry.amount += recordPay(r);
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
    entry.lastPayment.amount += recordPay(r);
    entry.lastPayment.days += 1;
  }
  return [...bySeller.values()].sort((a, b) => b.amount - a.amount || a.userName.localeCompare(b.userName));
}

// Sample Total venta figures around each threshold and rounding edge (defaults: 2000,
// 2549, 2550, 3000, 3500), each with its pay under the rules.
export interface SellerPayExample {
  totalSold: number;
  pay: number;
}

export function sellerPayExamples(rules: SellerPayRules = DEFAULT_PAY_RULES): SellerPayExample[] {
  const half = Math.ceil(rules.stepSales / 2);
  const sales = [
    Math.max(0, rules.baseThreshold - 5 * rules.stepSales),
    rules.baseThreshold + half - 1,
    rules.baseThreshold + half,
    rules.highThreshold,
    rules.highThreshold + 5 * rules.stepSales,
  ];
  return [...new Set(sales)].sort((a, b) => a - b).map((totalSold) => ({ totalSold, pay: sellerPay(totalSold, rules) }));
}

// The pay rules typed in the edit form, or null while any field is empty, not a whole
// number, out of range, or the second tier starts below the base threshold (the same
// checks the Server Action makes). Drives the form's live example.
export function parsePayRules(values: Record<keyof SellerPayRules, string>): SellerPayRules | null {
  const rules = {} as SellerPayRules;
  for (const key of Object.keys(DEFAULT_PAY_RULES) as (keyof SellerPayRules)[]) {
    const text = values[key].trim();
    const value = Number(text);
    if (text === "" || !Number.isInteger(value) || value < 0) return null;
    rules[key] = value;
  }
  if (rules.stepSales < 1 || rules.highThreshold < rules.baseThreshold) return null;
  return rules;
}
