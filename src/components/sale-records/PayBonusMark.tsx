import { formatCurrency } from "@/lib/money/pricing";
import type { TranslateFn } from "@/lib/i18n/translations";

// The mark of a day whose Pago includes a bonus: a small violet gift icon (the amount
// is in its tooltip and screen-reader text, so it never widens the cell).
export function PayBonusMark({ amount, t }: { amount: number; t: TranslateFn }) {
  const label = t("pay.bonusIncluded", { amount: formatCurrency(amount) });
  return (
    <span
      title={label}
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3 w-3">
        <path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
