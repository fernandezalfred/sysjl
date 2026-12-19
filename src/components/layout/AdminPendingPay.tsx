"use client";

import { useCallback, useRef, useState } from "react";
import { formatCurrency } from "@/lib/money/pricing";
import type { SellerPending } from "@/lib/money/seller-pay";
import { totalAdvances, type SellerAdvances } from "@/lib/money/pay-advances";
import { AdvancesModal, type AdvancesModalHandle } from "@/components/layout/advances/AdvancesModal";
import { PendingPayRow } from "@/components/layout/PendingPayRow";
import { IconButton } from "@/components/layout/PayIconButton";
import { useDismissOnOutside } from "@/hooks/useDismissOnOutside";
import { usePendingPayActions } from "@/hooks/usePendingPayActions";
import type { TranslateFn } from "@/lib/i18n/translations";

interface AdminPendingPayProps {
  sellers: SellerPending[];
  // Each seller's advances: added, listed and edited from here (icons on each row and
  // in the header), and the "Descontar" badge on their row.
  advances: SellerAdvances[];
  t: TranslateFn;
}

// Admin header: the total still owed to all sellers, always visible on the button; the
// dropdown lists each seller with what they're owed, and manages their advances (add,
// view / edit / delete in a modal, deduct from the payment). Full width on phones, a
// panel aligned to the right on wider screens.
export function AdminPendingPay({ sellers, advances, t }: AdminPendingPayProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const advancesModal = useRef<AdvancesModalHandle>(null);
  const advancesTotal = totalAdvances(advances);
  const canAddAdvance = advances.some((a) => a.active);
  const totalAmount = sellers.reduce((sum, s) => sum + s.amount, 0);
  const owedCount = sellers.filter((s) => s.days > 0).length;

  function advancesOf(userId: string) {
    return advances.find((a) => a.userId === userId && a.total > 0);
  }

  const { paying, handlePayAll, handleUndo } = usePendingPayActions(t, advancesOf);
  const close = useCallback(() => setOpen(false), []);
  useDismissOnOutside(rootRef, open, close);

  return (
    <div ref={rootRef} className="relative w-full sm:w-auto">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="admin-pending-pay"
        className="flex w-full items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-sky-500/[0.06] px-3 py-1.5 text-left transition hover:bg-sky-500/10 sm:min-w-56"
      >
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-foreground/60">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-sky-500" />
            {t("adminPay.title")}
          </span>
          <span className="flex items-baseline gap-2 whitespace-nowrap">
            <strong className="text-base tabular-nums text-sky-700 dark:text-sky-300">{formatCurrency(totalAmount)}</strong>
            <span className="text-[11px] text-foreground/55">{t("adminPay.sellers", { count: owedCount })}</span>
          </span>
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`h-4 w-4 flex-shrink-0 text-foreground/60 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          id="admin-pending-pay"
          className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-xl border border-foreground/10 bg-background shadow-xl sm:left-auto sm:w-max sm:min-w-80 sm:max-w-[30rem]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-foreground/10 py-1.5 pr-2 pl-3 sm:pl-4">
            <p className="min-w-0 truncate text-xs font-medium text-foreground/60">{t("adminPay.listHeading")}</p>
            <div className="flex flex-shrink-0 items-center gap-1.5">
              <span className="text-[11px] whitespace-nowrap text-foreground/55 sm:text-xs">
                {t("advances.title")}:{" "}
                <strong className="tabular-nums text-amber-700 dark:text-amber-300">{formatCurrency(advancesTotal)}</strong>
              </span>
              <IconButton
                label={t("advances.add")}
                onClick={() => advancesModal.current?.show({ kind: "create" })}
                disabled={!canAddAdvance}
                tone="amber"
              >
                <path d="M12 5v14M5 12h14" />
              </IconButton>
            </div>
          </div>
          {sellers.length === 0 ? (
            <p className="px-4 py-4 text-sm text-foreground/60">{t("adminPay.empty")}</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-foreground/10 overflow-y-auto">
              {sellers.map((seller) => (
                <PendingPayRow
                  key={seller.userId}
                  seller={seller}
                  sellerAdvances={advances.find((a) => a.userId === seller.userId)}
                  advance={advancesOf(seller.userId)}
                  paying={paying}
                  onPayAll={handlePayAll}
                  onUndo={handleUndo}
                  onAddAdvance={(userId) => advancesModal.current?.show({ kind: "create", userId })}
                  onViewAdvances={(userId) => advancesModal.current?.show({ kind: "list", userId })}
                  t={t}
                />
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {/* Outside the dropdown, so it stays mounted while the modal is open. */}
      <AdvancesModal ref={advancesModal} sellers={advances} t={t} />
    </div>
  );
}
