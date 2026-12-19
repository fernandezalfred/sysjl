import { prisma } from "@/lib/prisma";
import { paidSellerPay, pendingSellerPay, totalSellerPay } from "@/lib/money/seller-pay";
import type { SellerPayTotals } from "@/components/layout/SellerPayBar";

// A seller's pay over every day they worked in the company, split into what was already
// paid and what the admin hasn't paid yet.
export async function getSellerPayTotals(companyId: string, userId: string): Promise<SellerPayTotals> {
  const rows = await prisma.dailyWorkRecord.findMany({
    where: { companyId, userId },
    select: { totalSold: true, payPaidAt: true, payEnabled: true, payRules: true, payBonus: true },
  });
  const records = rows.map((r) => ({ userId, totalSold: r.totalSold, payPaid: Boolean(r.payPaidAt), payEnabled: r.payEnabled, payRules: r.payRules, payBonus: r.payBonus }));
  return {
    earned: totalSellerPay(records, userId),
    paid: paidSellerPay(records, userId),
    pending: pendingSellerPay(records, userId),
  };
}
