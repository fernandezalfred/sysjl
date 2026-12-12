"use client";

import { useTransition } from "react";
import { setRecordPayBonus } from "@/actions/daily-work-records";
import { PayBonusMark } from "@/components/sale-records/PayBonusMark";
import { formatShortDate } from "@/lib/dates";
import { formatCurrency } from "@/lib/money/pricing";
import { DEFAULT_PAY_RULES, recordBonus, sellerPay } from "@/lib/money/seller-pay";
import { localizeError } from "@/lib/i18n/errors";
import { amountPrompt, errorAlert, successToast } from "@/lib/alerts";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { DailyRecordRow } from "@/types/daily-records";

interface PayBonusButtonProps {
  row: DailyRecordRow;
  t: TranslateFn;
}

// Admin only, next to the Pago pill: a small dashed "+" adds a bonus to the day's pay
// (a negative amount is a discount);
// once there is one, its gift mark opens the same popup to change or remove it. Icons
// only (label in the tooltip) so the cell doesn't grow. On a day already paid the mark
// is shown but can't be changed.
export function PayBonusButton({ row, t }: PayBonusButtonProps) {
  const [pending, startTransition] = useTransition();
  const bonus = recordBonus(row);

  if (row.payPaid) {
    return bonus !== 0 ? <PayBonusMark amount={bonus} t={t} /> : null;
  }

  async function handleClick() {
    const amount = await amountPrompt(t, {
      title: t("pay.bonusTitle", { name: row.userName }),
      text: t("pay.bonusText", { date: formatShortDate(row.date, t), amount: formatCurrency(sellerPay(row.totalSold, row.payRules ?? DEFAULT_PAY_RULES)) }),
      value: bonus,
      confirmText: t("pay.bonusSave"),
      invalidText: t("error.bonusInvalid"),
      allowNegative: true,
    });
    if (amount === null || amount === bonus) return;

    startTransition(async () => {
      const result = await setRecordPayBonus(row.workRecordId, amount);
      if (result.success) successToast(t(amount !== 0 ? "toast.bonusSaved" : "toast.bonusRemoved"));
      else errorAlert(t, localizeError(t, result.error ?? ""));
    });
  }

  const label = bonus !== 0 ? t("pay.editBonus") : t("pay.addBonus");
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      title={label}
      aria-label={label}
      className="inline-flex min-h-7 min-w-7 items-center justify-center rounded-full transition hover:ring-2 hover:ring-violet-500/50 disabled:opacity-60 sm:min-h-0 sm:min-w-0"
    >
      {bonus !== 0 ? (
        <PayBonusMark amount={bonus} t={t} />
      ) : (
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-dashed border-violet-500/70 text-violet-700 dark:text-violet-300">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3 w-3">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
      )}
    </button>
  );
}
