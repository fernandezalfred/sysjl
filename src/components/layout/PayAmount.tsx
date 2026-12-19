import { formatAmount, formatCurrency } from "@/lib/money/pricing";
import type { TranslateFn } from "@/lib/i18n/translations";

interface PayAmountProps {
  // The seller's unpaid Pago; null when they're up to date.
  owed: number | null;
  // Their listed advances (0 when none), taken off when the days are paid.
  advance: number;
  t: TranslateFn;
}

// The row's amount, the same badge on every row so they line up and none looks empty:
// "350 − 200 = 150 Bs" (owed, advance in amber, what's handed over), or with no advance
// "350 − 0 = 350 Bs" with a muted 0. "Bs" only after the final amount; each sign in a
// small circle centered on the seam between two colors. "✓" once up to date.
export function PayAmount({ owed, advance, t }: PayAmountProps) {
  if (owed === null) {
    return (
      <strong className="inline-flex min-w-12 flex-shrink-0 items-center justify-center rounded-md bg-emerald-500/10 px-2 py-1 text-sm font-bold text-emerald-700 ring-1 ring-emerald-500/25 sm:min-w-14 dark:text-emerald-400">
        ✓
      </strong>
    );
  }
  return (
    <span className="inline-flex flex-shrink-0 items-stretch overflow-hidden rounded-md text-[13px] font-semibold whitespace-nowrap tabular-nums ring-1 ring-sky-500/25 sm:text-sm">
      <span className="flex items-center bg-sky-500/10 py-1 pr-3 pl-2 text-sky-700 dark:text-sky-300">{formatAmount(owed)}</span>
      <SeamSign sign="−" />
      {advance > 0 ? (
        <span
          title={t("adminPay.advanceNote", { amount: formatCurrency(advance) })}
          className="flex items-center bg-amber-500/15 px-3 text-amber-700 dark:text-amber-300"
        >
          {formatAmount(advance)}
        </span>
      ) : (
        <span title={t("adminPay.noAdvance")} className="flex items-center bg-foreground/[0.04] px-3 text-foreground/35">
          0
        </span>
      )}
      <SeamSign sign="=" />
      <strong className="flex items-center bg-sky-600 py-1 pr-2 pl-3 text-sm font-bold text-white sm:text-[15px]">
        {formatAmount(owed - advance)}
        <BsSuffix />
      </strong>
    </span>
  );
}

// "Bs" after the final amount ("150 Bs"), slightly smaller than the number.
function BsSuffix() {
  return <span className="ml-0.5 text-[0.85em] font-semibold opacity-80">Bs</span>;
}

// A "−" or "=" in a small circle straddling the border between two colored parts of
// the amount badge (half over each).
function SeamSign({ sign }: { sign: string }) {
  return (
    <span
      className="relative z-10 -mx-2.5 flex h-5 w-5 flex-shrink-0 items-center justify-center self-center rounded-full bg-background text-xs leading-none font-bold text-foreground/60 shadow-sm ring-1 ring-foreground/15"
    >
      {sign}
    </span>
  );
}
