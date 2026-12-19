import { prisma } from "@/lib/prisma";
import { paidSellerPay, pendingPayBySeller, pendingSellerPay, totalSellerPay, type SellerPending } from "@/lib/money/seller-pay";
import type { SellerPayTotals } from "@/components/layout/SellerPayBar";

// What a record's Pago is worked out from.
const PAY_SELECT = { totalSold: true, payPaidAt: true, payEnabled: true, payRules: true, payBonus: true } as const;

// A seller's pay over every day they worked in the company, split into what was already
// paid and what the admin hasn't paid yet.
export async function getSellerPayTotals(companyId: string, userId: string): Promise<SellerPayTotals> {
  const rows = await prisma.dailyWorkRecord.findMany({ where: { companyId, userId }, select: PAY_SELECT });
  const records = rows.map((r) => ({ userId, totalSold: r.totalSold, payPaid: Boolean(r.payPaidAt), payEnabled: r.payEnabled, payRules: r.payRules, payBonus: r.payBonus }));
  return {
    earned: totalSellerPay(records, userId),
    paid: paidSellerPay(records, userId),
    pending: pendingSellerPay(records, userId),
  };
}

// Admins: what every seller of the company is still owed, for the header's dropdown.
export async function getPendingPayBySeller(companyId: string): Promise<SellerPending[]> {
  const rows = await prisma.dailyWorkRecord.findMany({
    where: { companyId },
    select: { ...PAY_SELECT, userId: true, user: { select: { name: true } } },
  });
  return pendingPayBySeller(
    rows.map((r) => ({ userId: r.userId, userName: r.user.name, totalSold: r.totalSold, payPaid: Boolean(r.payPaidAt), payPaidAt: r.payPaidAt, payEnabled: r.payEnabled, payRules: r.payRules, payBonus: r.payBonus })),
  );
}
