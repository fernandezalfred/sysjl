import { formatCurrency } from "@/lib/money/pricing";
import type { TranslateFn } from "@/lib/i18n/translations";

// The tooltip of a day's bonus: "Includes a bonus of Bs 50" or, when negative,
// "Includes a discount of Bs 50".
export function bonusLabel(amount: number, t: TranslateFn): string {
  return amount < 0
    ? t("pay.discountIncluded", { amount: formatCurrency(-amount) })
    : t("pay.bonusIncluded", { amount: formatCurrency(amount) });
}

// The mark of a day whose Pago includes a bonus (a small violet gift icon) or a discount
// (a small red "−"); the amount is in its tooltip and screen-reader text, so it never
// widens the cell.
export function PayBonusMark({ amount, t }: { amount: number; t: TranslateFn }) {
  const label = bonusLabel(amount, t);
  const discount = amount < 0;
  return (
    <span
      title={label}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white ${discount ? "bg-red-600" : "bg-violet-600"}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3 w-3">
        <path d={discount ? "M5 12h14" : "M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z"} />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
