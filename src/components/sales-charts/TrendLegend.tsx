import { DEFAULT_TREND_LINES, type UserTrend } from "@/lib/sales-charts";
import type { TranslateFn } from "@/lib/i18n/translations";

interface TrendLegendProps {
  series: UserTrend["series"];
  shown: Set<string>;
  colorOf: (userId: string) => string;
  onToggle: (userId: string) => void;
  onShowAll: () => void;
  onShowTop: () => void;
  t: TranslateFn;
}

// The legend switches lines on and off; with many sellers it scrolls.
export function TrendLegend({ series, shown, colorOf, onToggle, onShowAll, onShowTop, t }: TrendLegendProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <ul className="styled-scroll flex max-h-28 flex-wrap gap-x-1 gap-y-1 overflow-y-auto text-xs">
        {series.map((s) => {
          const on = shown.has(s.userId);
          return (
            <li key={s.userId}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(s.userId)}
                className={`flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-foreground/5 sm:px-1.5 sm:py-0.5 ${
                  on ? "text-foreground/80" : "text-foreground/40 line-through"
                }`}
              >
                <svg viewBox="0 0 10 10" aria-hidden="true" className="h-2.5 w-2.5 flex-shrink-0">
                  <circle cx="5" cy="5" r="5" fill={colorOf(s.userId)} opacity={on ? 1 : 0.35} />
                </svg>
                {s.userName}
              </button>
            </li>
          );
        })}
      </ul>
      {series.length > DEFAULT_TREND_LINES ? (
        <div className="flex flex-wrap gap-3 text-xs">
          <button type="button" onClick={onShowAll} className="text-sky-700 hover:underline dark:text-sky-300">
            {t("trend.showAll", { count: series.length })}
          </button>
          <button type="button" onClick={onShowTop} className="text-sky-700 hover:underline dark:text-sky-300">
            {t("trend.showTop", { count: DEFAULT_TREND_LINES })}
          </button>
        </div>
      ) : null}
    </div>
  );
}
