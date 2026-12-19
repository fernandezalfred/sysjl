import type { RefObject } from "react";
import type { TranslateFn } from "@/lib/i18n/translations";

interface NotesToolbarProps {
  query: string;
  onQueryChange: (query: string) => void;
  onNew: () => void;
  searchRef: RefObject<HTMLInputElement | null>;
  t: TranslateFn;
}

// The search box ("/" focuses it) and the "Nueva nota" button.
export function NotesToolbar({ query, onQueryChange, onNew, searchRef, t }: NotesToolbarProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative flex-1">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-foreground/40">
          <SearchIcon />
        </span>
        <label htmlFor="notes-search" className="sr-only">
          {t("notes.search")}
        </label>
        <input
          ref={searchRef}
          id="notes-search"
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={t("notes.searchPlaceholder")}
          className="min-h-11 w-full rounded-xl border border-foreground/15 bg-background py-2 pr-3 pl-9 text-base shadow-sm placeholder:text-foreground/40 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/30 focus:outline-none sm:text-sm"
        />
      </div>
      <button
        type="button"
        onClick={onNew}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700"
      >
        <span aria-hidden="true" className="text-lg leading-none">
          +
        </span>
        {t("notes.new")}
      </button>
    </div>
  );
}

// Shown when the user has no notes at all.
export function NotesEmptyState({ onNew, t }: { onNew: () => void; t: TranslateFn }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-foreground/20 px-6 py-16 text-center">
      <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-500/10 text-2xl">
        📝
      </span>
      <p className="text-base font-semibold">{t("notes.emptyTitle")}</p>
      <p className="max-w-sm text-sm text-foreground/60">{t("notes.emptyText")}</p>
      <button
        type="button"
        onClick={onNew}
        className="mt-2 inline-flex min-h-10 items-center rounded-lg bg-foreground px-4 text-sm font-medium text-background hover:opacity-90"
      >
        {t("notes.createFirst")}
      </button>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true" className="h-4 w-4">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4-4" />
    </svg>
  );
}
