import { formatCurrency } from "@/lib/money/pricing";
import { sellerPayExamples, type SellerPayRules } from "@/lib/money/seller-pay";
import type { TranslateFn } from "@/lib/i18n/translations";

function TierRow({ label, value }: { label: string; value: string }) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2.5">
      <span className="text-sm text-foreground/80">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </li>
  );
}

// The company's pay tiers, the rounding rule and a few worked examples.
export function PayRulesSummary({ rules: r, t }: { rules: SellerPayRules; t: TranslateFn }) {
  const money = formatCurrency;
  const step = money(r.stepSales);

  return (
    <>
      <ul className="divide-y divide-foreground/10 rounded-md border border-foreground/10">
        <TierRow
          label={t("account.payTierBase", { threshold: money(r.baseThreshold) })}
          value={t("account.payTierBaseValue", { amount: money(r.basePay) })}
        />
        <TierRow
          label={t("account.payTierLow", { from: money(r.baseThreshold), to: money(r.highThreshold) })}
          value={t("account.payTierStepValue", { amount: money(r.stepAmount), step })}
        />
        <TierRow
          label={t("account.payTierHigh", { from: money(r.highThreshold) })}
          value={t("account.payTierStepValue", { amount: money(r.highStepAmount), step })}
        />
      </ul>

      <p className="text-xs text-foreground/70">
        {t("account.payRounding", { threshold: money(r.baseThreshold), step, half: money(Math.ceil(r.stepSales / 2)) })}
      </p>

      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-medium text-foreground/70">{t("account.payExamples")}</h3>
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-left text-xs text-foreground/60">
              <th className="pb-1 font-medium">{t("account.payExampleSales")}</th>
              <th className="pb-1 text-right font-medium">{t("account.payExamplePay")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-foreground/10">
            {sellerPayExamples(r).map(({ totalSold, pay }) => (
              <tr key={totalSold}>
                <td className="py-1.5">{money(totalSold)}</td>
                <td className="py-1.5 text-right font-semibold text-emerald-700 dark:text-emerald-400">{money(pay)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
