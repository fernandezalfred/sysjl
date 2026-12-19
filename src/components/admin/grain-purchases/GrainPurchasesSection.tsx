"use client";

import { formatShortDate } from "@/lib/dates";
import { CreateGrainPurchaseForm } from "@/components/admin/grain-purchases/CreateGrainPurchaseForm";
import { EditGrainDayForm } from "@/components/admin/grain-purchases/EditGrainDayForm";
import { GrainCostsCard } from "@/components/admin/grain-purchases/GrainCostsCard";
import type { GrainCostMap } from "@/lib/grain-costs";
import { groupGrainDays, type GrainDay } from "@/lib/grain-days";
import { GRAIN_LABEL_KEYS, GrainDaysCards, GrainDaysTable } from "@/components/admin/grain-purchases/GrainDayList";
import { RepeatLastDayButton } from "@/components/admin/stock-purchases/RepeatLastDayButton";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import type { StockPurchaseRow } from "@/types/admin";
import { useBackdropClose } from "@/hooks/useBackdropClose";
import { useFormDialog } from "@/hooks/useFormDialog";
import { usePagination } from "@/hooks/usePagination";
import { Pagination } from "@/components/ui/Pagination";

interface GrainPurchasesSectionProps {
  purchases: StockPurchaseRow[];
  // The current price per quartilla of each grain (shown at the top, used by new purchases).
  costs: GrainCostMap;
  locale: Locale;
}

type Mode = { type: "create" } | { type: "edit"; day: GrainDay };

// The Grains history: one row per day with each grain's quartillas, the day's total
// cost and vehicles, and one edit button for the whole day.
export function GrainPurchasesSection({ purchases, costs, locale }: GrainPurchasesSectionProps) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const backdropClose = useBackdropClose();
  const { dialogRef, content: mode, formKey, open, close } = useFormDialog<Mode>({ type: "create" });
  const { pageItems: days, ...pager } = usePagination(groupGrainDays(purchases));

  function openCreate() {
    open({ type: "create" });
  }

  function openEdit(day: GrainDay) {
    open({ type: "edit", day });
  }

  return (
    <>
      <GrainCostsCard costs={costs} grainLabelKeys={GRAIN_LABEL_KEYS} t={t} />
      <section aria-labelledby="grain-purchases-heading" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="grain-purchases-heading"
            className="text-sm font-medium uppercase tracking-wide text-foreground/70"
          >
            {t("stock.purchaseHistory")}
          </h2>
          <div className="flex items-start gap-2">
            <RepeatLastDayButton t={t} />
            <button
              type="button"
              onClick={openCreate}
              className="min-h-10 rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background sm:min-h-0 sm:px-3"
            >
              {t("stock.newPurchase")}
            </button>
          </div>
        </div>

        {purchases.length === 0 ? (
          <p className="text-sm text-foreground/70">{t("stock.noPurchases")}</p>
        ) : (
          <>
            <GrainDaysTable days={days} onEdit={openEdit} t={t} />
            <GrainDaysCards days={days} onEdit={openEdit} t={t} />
          </>
        )}

        <Pagination {...pager} t={t} />

        <dialog
          ref={dialogRef}
          {...backdropClose}
          className="w-[calc(100%-1.5rem)] max-h-[90dvh] max-w-md overflow-y-auto rounded-2xl border border-foreground/10 bg-background p-4 text-foreground sm:p-6"
        >
          <h3 className="mb-4 text-sm font-medium">
            {mode.type === "create" ? t("stock.newPurchase") : `${t("grainDay.edit")} — ${formatShortDate(mode.day.date, t)}`}
          </h3>
          {mode.type === "create" ? (
            <CreateGrainPurchaseForm
              key={formKey}
              costs={costs}
              grainLabelKeys={GRAIN_LABEL_KEYS}
              onSaved={close}
              onCancel={close}
              t={t}
            />
          ) : (
            <EditGrainDayForm
              key={formKey}
              day={mode.day}
              currentCosts={costs}
              grainLabelKeys={GRAIN_LABEL_KEYS}
              onSaved={close}
              onCancel={close}
              t={t}
            />
          )}
        </dialog>
      </section>
    </>
  );
}
