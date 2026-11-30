import { formatCurrency } from "@/lib/money/pricing";
import { SELLER_PAY_RULES, sellerPayExamples } from "@/lib/money/seller-pay";
import type { Locale, TranslateFn } from "@/lib/i18n/translations";
import { PayWorkersSwitch } from "@/components/account/PayWorkersSwitch";

interface TierRowProps {
  label: string;
  value: string;
}

function TierRow({ label, value }: TierRowProps) {
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2.5">
      <span className="text-sm text-foreground/80">{label}</span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </li>
  );
}

interface SellerPayRulesCardProps {
  t: TranslateFn;
  locale: Locale;
  // The company the admin acts in; null for the super admin before any company exists.
  company: { name: string; payWorkers: boolean } | null;
}

// The seller pay tiers and the company's worker pay switch (admins only; the page
// decides who sees it). With pay off, the tiers are dimmed: new records get no Pago.
export function SellerPayRulesCard({
  t,
  locale,
  company,
}: SellerPayRulesCardProps) {
  const r = SELLER_PAY_RULES;
  const payOff = company?.payWorkers === false;
  const money = formatCurrency;
  const step = money(r.stepSales);

  return (
    <section className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-foreground/10 p-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">{t("account.payHeading")}</h2>
        <p className="text-xs text-foreground/70">{t("account.payIntro")}</p>
      </header>

      {company ? (
        <PayWorkersSwitch
          payWorkers={company.payWorkers}
          companyName={company.name}
          locale={locale}
        />
      ) : null}
      {payOff ? (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          {t("account.payWorkersOff")}
        </p>
      ) : null}

      <div className={`flex flex-col gap-4 ${payOff ? "opacity-50" : ""}`}>
        <ul className="divide-y divide-foreground/10 rounded-md border border-foreground/10">
          <TierRow
            label={t("account.payTierBase", {
              threshold: money(r.baseThreshold),
            })}
            value={t("account.payTierBaseValue", { amount: money(r.basePay) })}
          />
          <TierRow
            label={t("account.payTierLow", {
              from: money(r.baseThreshold),
              to: money(r.highThreshold),
            })}
            value={t("account.payTierStepValue", {
              amount: money(r.stepAmount),
              step,
            })}
          />
          <TierRow
            label={t("account.payTierHigh", { from: money(r.highThreshold) })}
            value={t("account.payTierStepValue", {
              amount: money(r.highStepAmount),
              step,
            })}
          />
        </ul>

        <p className="text-xs text-foreground/70">
          {t("account.payRounding", {
            threshold: money(r.baseThreshold),
            step,
            half: money(r.stepSales / 2),
          })}
        </p>

        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-foreground/70">
            {t("account.payExamples")}
          </h3>
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-foreground/60">
                <th className="pb-1 font-medium">
                  {t("account.payExampleSales")}
                </th>
                <th className="pb-1 text-right font-medium">
                  {t("account.payExamplePay")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foreground/10">
              {sellerPayExamples().map(({ totalSold, pay }) => (
                <tr key={totalSold}>
                  <td className="py-1.5">{money(totalSold)}</td>
                  <td className="py-1.5 text-right font-semibold text-emerald-700 dark:text-emerald-400">
                    {money(pay)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
