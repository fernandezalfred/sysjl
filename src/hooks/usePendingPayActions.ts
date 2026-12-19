import { useTransition } from "react";
import { payAllPendingForSeller, undoLastPayment } from "@/actions/daily-work-records";
import { actionErrorAlert, confirmAlert, successToast } from "@/lib/alerts";
import { formatCurrency } from "@/lib/money/pricing";
import type { SellerPending } from "@/lib/money/seller-pay";
import type { SellerAdvances } from "@/lib/money/pay-advances";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { ActionState } from "@/types/actions";

export function daysLabel(t: TranslateFn, days: number): string {
  return days === 1 ? t("pay.dayOne") : t("pay.days", { days });
}

// "Por pagar": pay a seller's owed days, or undo their last payment, after a confirmation.
export function usePendingPayActions(t: TranslateFn, advancesOf: (userId: string) => SellerAdvances | undefined) {
  const [paying, startPaying] = useTransition();

  // Paying the days also pays off the seller's listed advances: the confirmation
  // shows what's handed over (Pago minus advances).
  async function handlePayAll(seller: SellerPending) {
    const advance = advancesOf(seller.userId);
    const vars = { name: seller.userName, days: daysLabel(t, seller.days) };
    const text = advance
      ? t("adminPay.confirmPayAllWithAdvance", {
          ...vars,
          amount: formatCurrency(seller.amount - advance.total),
          advance: formatCurrency(advance.total),
        })
      : t("adminPay.confirmPayAll", { ...vars, amount: formatCurrency(seller.amount) });
    if (!(await confirmAlert(t, text, { danger: true, confirmText: t("adminPay.payDays", { days: daysLabel(t, seller.days) }) }))) return;
    runAction(() => payAllPendingForSeller(seller.userId), "toast.payAllPaid");
  }

  async function handleUndo(seller: SellerPending) {
    const last = seller.lastPayment;
    if (!last) return;
    const text = t("adminPay.confirmUndo", {
      name: seller.userName,
      amount: formatCurrency(last.amount),
      days: daysLabel(t, last.days),
    });
    if (!(await confirmAlert(t, text, { confirmText: t("adminPay.undo") }))) return;
    runAction(() => undoLastPayment(seller.userId), "toast.paymentUndone");
  }

  function runAction(action: () => Promise<ActionState>, toastKey: "toast.payAllPaid" | "toast.paymentUndone") {
    startPaying(async () => {
      const result = await action();
      if (result.success) successToast(t(toastKey));
      else actionErrorAlert(t, result.error);
    });
  }

  return { paying, handlePayAll, handleUndo };
}
