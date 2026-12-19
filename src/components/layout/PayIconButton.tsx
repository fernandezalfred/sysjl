import type { ReactNode } from "react";

interface IconButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone: "amber" | "neutral";
  // Shown in a small bubble on the icon (e.g. how many advances).
  count?: number;
  children: ReactNode;
}

// A small square icon button; the label is its tooltip and accessible name.
export function IconButton({ label, onClick, disabled, tone, count, children }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`relative inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md transition disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:w-7 ${
        tone === "amber"
          ? "text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
          : "text-foreground/55 hover:bg-foreground/5 hover:text-foreground"
      }`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
        {children}
      </svg>
      {count ? (
        <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-amber-600 px-0.5 text-[9px] leading-none font-bold text-white tabular-nums">
          {count}
        </span>
      ) : null}
    </button>
  );
}
