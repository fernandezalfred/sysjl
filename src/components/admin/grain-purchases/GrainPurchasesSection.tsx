"use client";

import { dayShadeClass } from "@/components/ui/day-shade";
import { useRef, useState } from "react";
import { formatCurrency } from "@/lib/money/pricing";
import { formatShortDate } from "@/lib/dates";
import { CreateGrainPurchaseForm } from "@/components/admin/grain-purchases/CreateGrainPurchaseForm";
import { EditGrainDayForm } from "@/components/admin/grain-purchases/EditGrainDayForm";
import { GrainCostsCard } from "@/components/admin/grain-purchases/GrainCostsCard";
import type { GrainCostMap } from "@/lib/grain-costs";
import { GRAINS, groupGrainDays, type GrainDay } from "@/lib/grain-days";
import { RepeatLastDayButton } from "@/components/admin/stock-purchases/RepeatLastDayButton";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import type { GrainProduct, StockPurchaseRow } from "@/types/admin";
import { useBackdropClose } from "@/hooks/useBackdropClose";
import { usePagination } from "@/hooks/usePagination";
import { Pagination } from "@/components/ui/Pagination";
import { EditButton } from "@/components/ui/EditButton";

interface GrainPurchasesSectionProps {
  purchases: StockPurchaseRow[];
  // The current price per quartilla of each grain (shown at the top, used by new purchases).
  costs: GrainCostMap;
  locale: Locale;
}

type Mode = { type: "create" } | { type: "edit"; day: GrainDay };

const GRAIN_LABEL_KEYS: Record<GrainProduct, string> = {
  MAIZ_PELADO: "product.maizPelado",
  MAIZ_CASCARA: "product.maizCascara",
  HABA: "product.haba",
};

const QUANTITY_FORMAT = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 2 });

// A grain's quartillas that day ("—" when it wasn't bought).
function formatQuantity(quantity: number): string {
  return quantity > 0 ? QUANTITY_FORMAT.format(quantity) : "—";
}

// "V2" next to a day's total cost: how many vehicles its grains were for.
function VehiclesBadge({ vehicles, t }: { vehicles: number; t: TranslateFn }) {
  const label = vehicles === 1 ? t("vehicles.badgeOne") : t("vehicles.badge", { count: vehicles });
  return (
    <span
      title={label}
      aria-label={label}
      className="ml-2 rounded-full bg-sky-600 px-2 py-0.5 text-xs font-bold text-white dark:bg-sky-500"
    >
      V{vehicles}
    </span>
  );
}

// The Grains history: one row per day with each grain's quartillas, the day's total
// cost and vehicles, and one edit button for the whole day.
export function GrainPurchasesSection({ purchases, costs, locale }: GrainPurchasesSectionProps) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropClose = useBackdropClose();
  const [mode, setMode] = useState<Mode>({ type: "create" });
  // See StockPurchasesSection for why this is needed: without a fresh `key` on every
  // open, reopening in the same mode reuses the same form instance, whose stale
  // success state re-closes the dialog as soon as it's reopened.
  const [formKey, setFormKey] = useState(0);
  const { pageItems: days, ...pager } = usePagination(groupGrainDays(purchases));

  function openCreate() {
    setMode({ type: "create" });
    setFormKey((k) => k + 1);
    dialogRef.current?.showModal();
  }

  function openEdit(day: GrainDay) {
    setMode({ type: "edit", day });
    setFormKey((k) => k + 1);
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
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
            <div className="hidden overflow-x-auto rounded-lg border border-foreground/10 md:block">
              <table className="w-full text-sm">
                <thead className="bg-foreground/[0.03] text-left text-foreground/70">
                  <tr>
                    <th className="px-4 py-2 font-medium">{t("grainDay.date")}</th>
                    {GRAINS.map((grain) => (
                      <th key={grain} className="px-4 py-2 text-right font-medium">
                        {t(GRAIN_LABEL_KEYS[grain])}
                      </th>
                    ))}
                    <th className="px-4 py-2 text-right font-medium">{t("stock.totalCost")}</th>
                    <th className="px-4 py-2 font-medium">{t("adminProducts.setBy")}</th>
                    <th className="px-4 py-2 font-medium" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-foreground/10">
                  {days.map((day, index) => (
                    <tr key={day.date} className={dayShadeClass(index)}>
                      <td className="whitespace-nowrap px-4 py-2 font-medium">{formatShortDate(day.date, t)}</td>
                      {GRAINS.map((grain) => (
                        <td key={grain} className="px-4 py-2 text-right tabular-nums">
                          {formatQuantity(day.quantities[grain])}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-4 py-2 text-right font-semibold">
                        {formatCurrency(day.totalCost)}
                        <VehiclesBadge vehicles={day.vehicles} t={t} />
                      </td>
                      <td className="px-4 py-2">{day.createdByNames.join(", ")}</td>
                      <td className="px-4 py-2 text-right">
                        <EditButton onClick={() => openEdit(day)} label={t("grainDay.edit")} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="flex flex-col gap-2 md:hidden">
              {days.map((day, index) => (
                <li key={day.date} className={`rounded-lg border border-foreground/10 p-3 ${dayShadeClass(index)}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                      <p className="text-sm font-semibold uppercase tracking-wide">{formatShortDate(day.date, t)}</p>
                      <p className="font-semibold">
                        {formatCurrency(day.totalCost)}
                        <VehiclesBadge vehicles={day.vehicles} t={t} />
                      </p>
                    </div>
                    <EditButton onClick={() => openEdit(day)} label={t("grainDay.edit")} />
                  </div>
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    {GRAINS.map((grain) => (
                      <div key={grain}>
                        <dt className="text-foreground/60">{t(GRAIN_LABEL_KEYS[grain])}</dt>
                        <dd className="font-medium">{formatQuantity(day.quantities[grain])}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-1 text-xs text-foreground/60">{day.createdByNames.join(", ")}</p>
                </li>
              ))}
            </ul>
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
