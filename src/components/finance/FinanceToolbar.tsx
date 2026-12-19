import type { Granularity } from "@/lib/date-buckets";
import type { TranslateFn } from "@/lib/i18n/translations";
import { useHideOnScrollDown } from "@/hooks/useHideOnScrollDown";

// Día / Semana / Mes pick one period; "all" is every record since the first sale.
export type FinanceView = Granularity | "all";
const VIEWS: FinanceView[] = ["day", "week", "month", "all"];

interface FinanceToolbarProps {
  view: FinanceView;
  onViewChange: (view: FinanceView) => void;
  // Every period with data, oldest first.
  periods: string[];
  selected: string;
  onPeriodChange: (period: string) => void;
  label: (period: string) => string;
  t: TranslateFn;
}

// The view switch and the period picker. Pinned under the panel's top bar; slides away while scrolling down the page and comes back on scrolling up.
export function FinanceToolbar({ view, onViewChange, periods, selected, onPeriodChange, label, t }: FinanceToolbarProps) {
  const toolbarHidden = useHideOnScrollDown();
  return (
    <div
      className={`sticky top-[calc(var(--sticky-offset,0px)+0.5rem)] z-10 transition-[translate,opacity] duration-300 ease-out ${
        toolbarHidden ? "pointer-events-none -translate-y-[calc(100%+var(--sticky-offset,0px)+1rem)] opacity-0" : ""
      } flex flex-col gap-2 rounded-2xl border border-foreground/10 bg-background/90 p-2 shadow-md backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:flex-row sm:items-center sm:justify-between sm:p-4`}
    >
      <div role="group" aria-label={t("finance.view")} className="grid grid-cols-4 gap-1 rounded-xl bg-foreground/[0.06] p-1 sm:inline-flex">
        {VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => onViewChange(v)}
            className={`min-h-10 rounded-lg px-1 text-sm font-medium whitespace-nowrap transition-colors sm:px-4 ${
              view === v
                ? "bg-background text-foreground shadow-sm ring-1 ring-foreground/10"
                : "text-foreground/65 hover:text-foreground"
            }`}
          >
            {v === "all" ? (
              <>
                <span className="sm:hidden">{t("finance.sinceStartShort")}</span>
                <span className="hidden sm:inline">{t("finance.sinceStart")}</span>
              </>
            ) : (
              t(`trend.${v}`)
            )}
          </button>
        ))}
      </div>
      {view === "all" ? (
        <p className="px-1 text-xs text-foreground/70 sm:px-0 sm:text-sm">{t("finance.sinceStartHint")}</p>
      ) : (
        <label className="flex items-center gap-2 pl-1 text-sm font-medium text-foreground/70 sm:pl-0">
          {t("finance.period")}
          <select
            value={selected}
            onChange={(event) => onPeriodChange(event.target.value)}
            className="min-h-10 min-w-0 flex-1 rounded-lg border border-foreground/15 bg-background px-3 py-1.5 text-base text-foreground shadow-sm sm:flex-none sm:text-sm"
          >
            {[...periods].reverse().map((p) => (
              <option key={p} value={p}>
                {label(p)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
