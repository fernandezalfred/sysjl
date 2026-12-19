"use client";

import { translate, type Locale } from "@/lib/i18n/translations";
import type { WorkerOption } from "@/lib/worker-filter";

interface WorkerFilterProps {
  options: WorkerOption[];
  selectedId: string | null;
  onPick: (id: string | null) => void;
  locale: Locale;
}

// Admins: "Todos" or one worker, as chips.
export function WorkerFilter({ options, selectedId, onPick, locale }: WorkerFilterProps) {
  const t = (key: string) => translate(locale, key);

  return (
    <div role="group" aria-label={t("workerFilter.label")} className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-foreground/60">{t("workerFilter.label")}</span>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
        <Chip label={t("workerFilter.all")} active={selectedId === null} onClick={() => onPick(null)} />
        {options.map((option) => (
          <Chip key={option.id} label={option.name} initial={initialOf(option.name)} active={selectedId === option.id} onClick={() => onPick(option.id)} />
        ))}
      </div>
    </div>
  );
}

function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase();
}

interface ChipProps {
  label: string;
  initial?: string;
  active: boolean;
  onClick: () => void;
}

function Chip({ label, initial, active, onClick }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border py-1 pr-3.5 text-sm font-medium whitespace-nowrap transition-colors sm:min-h-9 ${
        initial ? "pl-1" : "pl-3.5"
      } ${
        active
          ? "border-sky-600 bg-sky-600 text-white shadow-sm dark:border-sky-500 dark:bg-sky-500 dark:text-sky-950"
          : "border-foreground/15 bg-foreground/[0.03] text-foreground/80 hover:border-sky-500/60 hover:bg-sky-500/10 hover:text-foreground"
      }`}
    >
      {initial ? (
        <span
          aria-hidden="true"
          className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${
            active ? "bg-white/25 text-white dark:bg-sky-950/20 dark:text-sky-950" : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
          }`}
        >
          {initial}
        </span>
      ) : null}
      <span className="uppercase">{label}</span>
    </button>
  );
}
