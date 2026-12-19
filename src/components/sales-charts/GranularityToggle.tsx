import type { Granularity } from "@/lib/date-buckets";
import type { TranslateFn } from "@/lib/i18n/translations";

const GRANULARITIES: Granularity[] = ["day", "week", "month"];

interface GranularityToggleProps {
  value: Granularity;
  onChange: (granularity: Granularity) => void;
  t: TranslateFn;
  className?: string;
}

// The charts' Día / Semana / Mes switch.
export function GranularityToggle({ value, onChange, t, className = "" }: GranularityToggleProps) {
  return (
    <div className={`inline-flex rounded-lg border border-foreground/15 p-1 ${className}`}>
      {GRANULARITIES.map((g) => (
        <button
          key={g}
          type="button"
          aria-pressed={value === g}
          onClick={() => onChange(g)}
          className={`min-h-9 rounded-md px-3 py-1 text-sm sm:min-h-0 ${
            value === g ? "bg-foreground/10 font-medium text-foreground" : "text-foreground/70"
          }`}
        >
          {t(`trend.${g}`)}
        </button>
      ))}
    </div>
  );
}
