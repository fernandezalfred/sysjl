"use client";

import { useMemo, useState } from "react";
import { buildEqualDaysComparison, buildNetProfitByPeriod, buildPeriodTotals } from "@/lib/money/seller-comparison";
import type { GrainsDeductions, UnitCosts } from "@/lib/money/revenue";
import type { Granularity } from "@/lib/date-buckets";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import type { DailyRecordRow } from "@/types/daily-records";
import { formatDayLabel, periodLabel } from "@/components/sales-charts/chart-theme";
import { FinanceToolbar, type FinanceView } from "@/components/finance/FinanceToolbar";
import { SellerComparisonChart } from "@/components/finance/SellerComparisonChart";
import { SellerComparisonBarChart } from "@/components/finance/SellerComparisonBarChart";
import { NetProfitChart } from "@/components/finance/NetProfitChart";
import { PeriodTotalsBoxes } from "@/components/finance/PeriodTotalsBoxes";

interface FinanceSectionProps {
  dailyRecords: DailyRecordRow[];
  unitCosts: UnitCosts;
  deductions: GrainsDeductions;
  locale: Locale;
}

// Admin only: every seller compared over the same number of days worked (for bonuses)
// in the chosen day, week, month or since the beginning, and the company's total Neto
// per period.
export function FinanceSection({ dailyRecords, unitCosts, deductions, locale }: FinanceSectionProps) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const [view, setView] = useState<FinanceView>("day");
  const [pickedPeriod, setPickedPeriod] = useState<string | null>(null);
  const sinceStart = view === "all";
  // Since the beginning: the Neto chart is drawn per month.
  const granularity: Granularity = sinceStart ? "month" : view;

  const periods = useMemo(
    () => buildNetProfitByPeriod(dailyRecords, unitCosts, deductions, granularity),
    [dailyRecords, unitCosts, deductions, granularity],
  );
  const selected = periods.find((p) => p.period === pickedPeriod)?.period ?? periods[periods.length - 1]?.period;
  const comparison = useMemo(
    () => buildEqualDaysComparison(dailyRecords, unitCosts, deductions, granularity, sinceStart ? null : (selected ?? null)),
    [dailyRecords, unitCosts, deductions, granularity, sinceStart, selected],
  );
  const totals = useMemo(
    () => buildPeriodTotals(dailyRecords, unitCosts, deductions, granularity, sinceStart ? null : (selected ?? null)),
    [dailyRecords, unitCosts, deductions, granularity, sinceStart, selected],
  );
  // Sellers by name: the order that gives each one their color.
  const sellerOrder = useMemo(() => {
    const names = new Map(dailyRecords.map((r) => [r.userId, r.userName]));
    return [...names.keys()].sort((a, b) => names.get(a)!.localeCompare(names.get(b)!));
  }, [dailyRecords]);
  const label = (p: string) => periodLabel(p, granularity, locale, t);

  if (!selected) return <p className="text-sm text-foreground/70">{t("trend.noData")}</p>;

  const periodText = sinceStart ? t("finance.sinceStart") : label(selected);
  // "en este día" / "en esta semana" / "en este mes" / "desde el inicio".
  const scope = t(`finance.scope.${view}`);

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <FinanceToolbar
        view={view}
        onViewChange={(v) => {
          setView(v);
          setPickedPeriod(null);
        }}
        periods={periods.map((p) => p.period)}
        selected={selected}
        onPeriodChange={setPickedPeriod}
        label={label}
        t={t}
      />

      <PeriodTotalsBoxes totals={totals} sellerOrder={sellerOrder} periodLabel={periodText} scope={scope} t={t} />

      {comparison.sellers.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-foreground/15 p-6 text-center text-sm text-foreground/65">
          {t("finance.noRecords", { scope })}
        </p>
      ) : (
        <>
          <div className="flex items-start gap-3 rounded-2xl border border-violet-500/20 bg-violet-500/[0.06] p-3 sm:p-4">
            <span className="flex h-9 min-w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 px-2 text-sm font-semibold tabular-nums text-violet-700 dark:text-violet-300">
              {comparison.days}
            </span>
            <div>
              <p className="text-sm font-semibold">{t("finance.bonusTitle")}</p>
              <p className="text-sm text-foreground/70">{t(comparison.days === 1 ? "finance.comparisonHintOne" : "finance.comparisonHint", { days: comparison.days, scope })}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:gap-6 xl:grid-cols-2">
            <SellerComparisonBarChart comparison={comparison} sellerOrder={sellerOrder} scope={scope} t={t} />
            <SellerComparisonChart
              comparison={comparison}
              sellerOrder={sellerOrder}
              dayLabel={(date) => formatDayLabel(date, locale)}
              scope={scope}
              t={t}
            />
          </div>
        </>
      )}
      <NetProfitChart periods={periods} label={label} granularity={granularity} t={t} />
    </div>
  );
}
