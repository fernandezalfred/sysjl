import { formatCurrency } from "@/lib/money/pricing";
import type { SellerPending } from "@/lib/money/seller-pay";
import type { SellerAdvances } from "@/lib/money/pay-advances";
import type { TranslateFn } from "@/lib/i18n/translations";
import { daysLabel } from "@/hooks/usePendingPayActions";
import { PayAmount } from "@/components/layout/PayAmount";
import { IconButton } from "@/components/layout/PayIconButton";

interface PendingPayRowProps {
  seller: SellerPending;
  // The seller's advances entry (icons next to the name); undefined when they can't get any.
  sellerAdvances: SellerAdvances | undefined;
  // Their listed advances, when there are any (taken off when the days are paid).
  advance: SellerAdvances | undefined;
  paying: boolean;
  onPayAll: (seller: SellerPending) => void;
  onUndo: (seller: SellerPending) => void;
  onAddAdvance: (userId: string) => void;
  onViewAdvances: (userId: string) => void;
  t: TranslateFn;
}

// One seller in the "Por pagar" dropdown: name and advance icons, days owed (or the undo
// of their last payment), the "Pagar" button and the amount badge.
export function PendingPayRow({ seller, sellerAdvances, advance, paying, onPayAll, onUndo, onAddAdvance, onViewAdvances, t }: PendingPayRowProps) {
  return (
    <li className="flex items-center gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
      {/* Name, pay button, "=" and amount packed together, no gaps between them. */}
      <div className="min-w-0">
        {/* The whole name (wrapping if it's long, never cut), then the advance icons. */}
        <div className="flex min-w-0 items-center gap-1">
          <span className="min-w-0 text-[13px] leading-snug font-medium break-words sm:text-sm">{seller.userName}</span>
          <SellerAdvanceIcons seller={sellerAdvances} onAdd={onAddAdvance} onView={onViewAdvances} t={t} />
        </div>
        {/* Second line: the days owed (and the advances), or once up to date the
            undo of their last payment in place of "Al día" (not once they have a
            pending advance: that closes the last payment). */}
        <div className="flex min-w-0 items-center">
          {seller.days === 0 && seller.lastPayment && !advance ? (
            <button
              type="button"
              onClick={() => onUndo(seller)}
              disabled={paying}
              className="-mx-1 flex min-w-0 items-center gap-1 rounded px-1 py-1 text-left text-[11px] font-medium text-foreground/60 transition hover:bg-foreground/5 hover:text-foreground disabled:opacity-60 sm:py-0.5 sm:text-xs"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3 w-3 flex-shrink-0">
                <path d="M3 7v6h6M3 13a9 9 0 103-6.7L3 9" />
              </svg>
              <span className="truncate">
                {t("adminPay.undoLastPayment", { amount: formatCurrency(seller.lastPayment.amount), days: daysLabel(t, seller.lastPayment.days) })}
              </span>
            </button>
          ) : (
            <span className="min-w-0 truncate text-[11px] text-foreground/55 sm:text-xs">
              {seller.days > 0 ? daysLabel(t, seller.days) : t("adminPay.upToDate")}
              {advance ? (
                <span className="text-amber-700 dark:text-amber-400">
                  {" · "}
                  {t("adminPay.advanceNote", { amount: formatCurrency(advance?.total ?? 0) })}
                </span>
              ) : null}
            </span>
          )}
        </div>
      </div>
      {seller.days > 0 ? (
        <button
          type="button"
          onClick={() => onPayAll(seller)}
          disabled={paying}
          aria-label={t("adminPay.payDays", { days: daysLabel(t, seller.days) })}
          title={t("adminPay.payDays", { days: daysLabel(t, seller.days) })}
          className="inline-flex min-h-10 flex-shrink-0 items-center rounded-md bg-red-600 px-2.5 text-[11px] font-semibold whitespace-nowrap text-white shadow-sm ring-1 ring-red-700/20 transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 active:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-8 sm:px-3 sm:text-xs"
        >
          {/* Just "Pagar"; the days are on the line below and in its tooltip. */}
          {t("pay.pay")}
        </button>
      ) : null}
      <div className="flex flex-shrink-0 items-center gap-1.5">
        {seller.days > 0 ? (
          <span aria-hidden="true" className="text-sm leading-none font-light text-foreground/35">
            =
          </span>
        ) : null}
        <PayAmount owed={seller.days > 0 ? seller.amount : null} advance={advance?.total ?? 0} t={t} />
      </div>
    </li>
  );
}

interface SellerAdvanceIconsProps {
  // The seller's advances entry; undefined for someone who can't get advances (not a
  // current seller and none on record).
  seller: SellerAdvances | undefined;
  onAdd: (userId: string) => void;
  onView: (userId: string) => void;
  t: TranslateFn;
}

// Next to a seller's name: add an advance, and view their advances (with how many).
function SellerAdvanceIcons({ seller, onAdd, onView, t }: SellerAdvanceIconsProps) {
  if (!seller) return null;
  const count = seller.advances.length;
  return (
    <span className="flex flex-shrink-0 items-center">
      {seller.active ? (
        <IconButton label={t("advances.add")} onClick={() => onAdd(seller.userId)} tone="amber">
          <path d="M12 5v14M5 12h14" />
        </IconButton>
      ) : null}
      {count > 0 ? (
        <IconButton label={t("advances.modalTitle", { name: seller.userName })} onClick={() => onView(seller.userId)} tone="neutral" count={count}>
          <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
        </IconButton>
      ) : null}
    </span>
  );
}
