"use client";

import { dayShadeClass } from "@/components/ui/day-shade";
import { LossMargin, loserBackgroundClass } from "@/components/sale-records/LossMargin";
import { Fragment, useRef, useState, type ReactNode } from "react";
import { LabeledAmount } from "@/components/sale-records/LabeledAmount";
import { ProductCell } from "@/components/sale-records/ProductCell";
import { formatCurrency } from "@/lib/money/pricing";
import { recordBonus, recordPay } from "@/lib/money/seller-pay";
import { DayHeaderButton } from "@/components/sale-records/DayHeaderButton";
import { newRecordDefaults, toEditableRecord } from "@/lib/editable-record";
import { UserCell } from "@/components/sale-records/UserCell";
import { PayBonusButton } from "@/components/sale-records/PayBonusButton";
import { PayPaidToggle } from "@/components/sale-records/PayPaidToggle";
import {
  buildNetProfitAfterPayByDate,
  recordAdjustedRevenue,
  type UnitCosts,
  type GrainsDeductions,
} from "@/lib/money/revenue";
import { CreateRecordForm } from "@/components/sale-records/CreateRecordForm";
import { EditRecordForm } from "@/components/sale-records/EditRecordForm";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import type { DailyRecordRow, DailyWorkRecordRow } from "@/types/daily-records";
import { useBackdropClose } from "@/hooks/useBackdropClose";
import { useGroupedPagination } from "@/hooks/usePagination";
import { useVisualViewportCssVars } from "@/hooks/useVisualViewportCssVars";
import { Pagination } from "@/components/ui/Pagination";
import { EditButton } from "@/components/ui/EditButton";

interface SaleRecordsSectionProps {
  dailyRecords: DailyRecordRow[];
  currentUserId: string | null;
  currentUserName: string | null;
  isAdmin: boolean;
  activeUsers: { id: string; name: string }[];
  locale: Locale;
  unitCosts: UnitCosts | null;
  deductions: GrainsDeductions | null;
  // An admin looking at one worker's view: no new record, no edit.
  readOnly?: boolean;
  // Admins: the "Trabajador" filter (and the picked worker's pay), under the heading.
  filter?: ReactNode;
}

type Mode = { type: "create" } | { type: "edit"; record: DailyWorkRecordRow };

function UserName({ name }: { name: string }) {
  return <div className="text-sm font-medium break-words uppercase text-sky-700 dark:text-sky-400">{name}</div>;
}

function TotalRevenueCell({ row, t }: { row: DailyRecordRow; t: TranslateFn }) {
  const soldRevenue =
    row.queso.revenue + row.yogurt.revenue + row.milkMoteRevenue;
  const remainingValue = row.queso.remainingValue + row.yogurt.remainingValue;

  return (
    <>
      <div>
        <LabeledAmount label={t("cell.sold")} amount={formatCurrency(soldRevenue)} />
      </div>
      <div className="text-xs text-foreground/70">
        <LabeledAmount label={t("cell.unsold")} amount={formatCurrency(remainingValue)} prefix="+" />
      </div>
      {/* Written like a sum on paper: Total venta, "+" No vendidos, a line under the
          amounts, and the result below it. The label stays as tooltip / screen-reader text. */}
      <div
        title={t("cell.soldPlusUnsold")}
        aria-label={`${t("cell.soldPlusUnsold")}: ${formatCurrency(soldRevenue + remainingValue)}`}
        className="flex justify-end"
      >
        <span className="text-amount mt-0.5 border-t-2 border-foreground/70 pt-0.5 pl-8 text-right font-bold whitespace-nowrap tabular-nums text-amber-700 dark:text-amber-400">
          {formatCurrency(soldRevenue + remainingValue)}
        </span>
      </div>
    </>
  );
}

interface DayGroup {
  date: string;
  rows: DailyRecordRow[];
}

// dailyRecords arrives sorted by createdAt descending; grouping preserves that
// order within each day while ordering the days themselves by date descending.
function groupByDay(rows: DailyRecordRow[]): DayGroup[] {
  const map = new Map<string, DailyRecordRow[]>();
  for (const row of rows) {
    const group = map.get(row.date);
    if (group) {
      group.push(row);
    } else {
      map.set(row.date, [row]);
    }
  }

  return Array.from(map.entries())
    .map(([date, groupRows]) => ({ date, rows: groupRows }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function SaleRecordsSection({
  dailyRecords,
  currentUserId,
  currentUserName,
  isAdmin,
  activeUsers,
  locale,
  unitCosts,
  deductions,
  readOnly = false,
  filter,
}: SaleRecordsSectionProps) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const backdropClose = useBackdropClose();
  // Keeps the record modal (and its Save button) above the phone keyboard.
  useVisualViewportCssVars();
  const [mode, setMode] = useState<Mode>({ type: "create" });
  // Bumped on every open so the create/edit form below always gets a fresh `key` —
  // without it, reopening in the same mode twice in a row (e.g. "New record" after
  // a successful create) reuses the same form instance. Its useActionState result
  // stays { success: true } from the prior save, and since `close` is a new function
  // reference on every render, the form's "call onSaved on success" effect re-fires
  // on the next render and immediately closes the dialog that was just reopened.
  const [formKey, setFormKey] = useState(0);
  const { pageItems: dayGroups, ...pager } = useGroupedPagination(groupByDay(dailyRecords), "rows");

  // The day's total Net profit minus seller pay for its header — admins only (unitCosts is null for
  // everyone else). Computed from every record, not just the current page, so a
  // day split across pages still shows its full total.
  const netProfitByDate = unitCosts ? buildNetProfitAfterPayByDate(dailyRecords, unitCosts, deductions ?? undefined) : null;
  function dayNetProfit(date: string) {
    const amount = netProfitByDate?.[date];
    if (amount === undefined) return null;
    return `${t("cell.earned")}: ${formatCurrency(amount)}`;
  }

  function netProfitOf(row: DailyRecordRow): number | null {
    return unitCosts ? recordAdjustedRevenue(row, unitCosts, deductions ?? undefined) : null;
  }

  // Admins see every seller's pay; a seller only their own.
  function canSeePay(row: DailyRecordRow): boolean {
    return isAdmin || row.userId === currentUserId;
  }

  function canEdit(row: DailyRecordRow): boolean {
    return !readOnly && (isAdmin || row.userId === currentUserId);
  }

  function openCreate() {
    setMode({ type: "create" });
    setFormKey((k) => k + 1);
    dialogRef.current?.showModal();
  }

  function openEdit(row: DailyRecordRow) {
    setMode({ type: "edit", record: toEditableRecord(row) });
    setFormKey((k) => k + 1);
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  return (
    <section aria-labelledby="records-heading" className="@container/records flex flex-col gap-3">
      {/* A named size container: table vs cards, and one vs two card columns, follow the
          width this section actually has (the panel sidebar takes part of the screen),
          not the screen width. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="records-heading"
          className="text-sm font-medium uppercase tracking-wide text-foreground/70"
        >
          {t("saleRecords.heading")}
        </h2>
        {currentUserId && !readOnly ? (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-10 rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background sm:min-h-0 sm:px-3"
          >
            {t("saleRecords.newRecord")}
          </button>
        ) : null}
      </div>
      {filter}

      {/* Full table only when the section is at least 70rem (1120px) wide: six columns
          kept on one line at the larger text sizes need about that much. */}
      <div className="fluid-text fluid-text-wide hidden overflow-clip rounded-lg border border-foreground/10 @min-[70rem]/records:block">
        <table className="w-full text-sm">
          {/* Header cells are pinned (sticky) under the panel bar while scrolling, so every
            column stays labeled; the wrapper uses overflow-clip, which keeps sticky working. */}
          <thead className="bg-foreground text-left text-xs uppercase tracking-wide text-background">
            {/* Vertical lines between columns (header and rows) so it's clear where each one ends. */}
            <tr className="divide-x divide-background/25">
              <th className="sticky top-[var(--sticky-offset,0px)] z-10 bg-foreground px-4 py-2 font-semibold">{t("table.user")}</th>
              <th className="sticky top-[var(--sticky-offset,0px)] z-10 bg-foreground px-4 py-2 font-semibold">{t("table.queso")}</th>
              <th className="sticky top-[var(--sticky-offset,0px)] z-10 bg-foreground px-4 py-2 font-semibold">{t("table.yogurt")}</th>
              <th className="sticky top-[var(--sticky-offset,0px)] z-10 bg-foreground px-4 py-2 font-semibold">{t("table.milkMote")}</th>
              <th className="sticky top-[var(--sticky-offset,0px)] z-10 bg-foreground px-4 py-2 font-semibold">{t("saleRecords.totalRevenue")}</th>
              <th className="sticky top-[var(--sticky-offset,0px)] z-10 bg-foreground px-4 py-2 font-semibold" />
            </tr>
          </thead>
          <tbody className="divide-y divide-foreground/10">
            {dayGroups.map((group, index) => (
              <Fragment key={group.date}>
                <tr>
                  <td colSpan={6} className="p-0">
                    <DayHeaderButton
                      date={group.date}
                      t={t}
                      className="px-4 py-2"
                      trailing={dayNetProfit(group.date)}
                    />
                  </td>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.id} className={`divide-x divide-foreground/15 align-top ${dayShadeClass(index)}`}>
                    <td className="px-4 py-2">
                      {currentUserId ? (
                        <UserCell
                          name={<UserName name={row.userName} />}
                          pay={recordPay(row)}
                          bonus={recordBonus(row)}
                          netProfit={netProfitOf(row)}
                          showPay={canSeePay(row)}
                          payEnabled={row.payEnabled}
                          payPaid={row.payPaid}
                          payToggle={isAdmin ? <PayPaidToggle row={row} t={t} /> : undefined}
                          bonusControl={isAdmin ? <PayBonusButton row={row} t={t} /> : undefined}
                          t={t}
                        />
                      ) : (
                        <UserName name={row.userName} />
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <ProductCell breakdown={row.queso} t={t} />
                    </td>
                    <td className="px-4 py-2">
                      <ProductCell breakdown={row.yogurt} t={t} />
                    </td>
                    <td className={`px-4 py-2 ${loserBackgroundClass(row.isDailyLoser)}`}>
                      <div className="text-amount whitespace-nowrap font-semibold">{formatCurrency(row.milkMoteRevenue)}</div>
                      {isAdmin ? <LossMargin lossMargin={row.lossMargin} /> : null}
                    </td>
                    <td
                      className={
                        row.isDailyWinner
                          ? "rounded-md bg-green-50 px-4 py-2 dark:bg-green-950/40"
                          : "px-4 py-2"
                      }
                    >
                      <TotalRevenueCell row={row} t={t} />
                    </td>
                    <td className="px-4 py-2 text-right">
                      {canEdit(row) ? (
                        <EditButton onClick={() => openEdit(row)} label={t("table.edit")} />
                      ) : null}
                    </td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cards when the table doesn't fit: one column, two once the section is 44rem
          (704px) wide so each card still has ~350px. */}
      <div className="flex flex-col gap-3 @min-[70rem]/records:hidden">
        {dayGroups.map((group, index) => (
          <div key={group.date} className={`fluid-text flex flex-col gap-2 rounded-lg ${dayShadeClass(index)} ${index % 2 === 1 ? "p-2" : ""}`}>
            <DayHeaderButton
              date={group.date}
              t={t}
              className="rounded-md px-3 py-1.5"
              trailing={dayNetProfit(group.date)}
            />
            <ul className="grid grid-cols-1 gap-3 @min-[44rem]/records:grid-cols-2">
              {group.rows.map((row) => (
                <li key={row.id} className="fluid-text @container rounded-lg border border-foreground/25 border-l-4 border-l-sky-600 bg-foreground/[0.03] p-3 shadow-sm dark:border-l-sky-400">
                  {/* One column, capped at max-w-sm, so every amount on the card lines up at
                      the same right edge and never drifts far from its label. */}
                  <div className="max-w-sm">
                    {currentUserId ? (
                      <UserCell
                        name={
                          <div className="flex items-start gap-2">
                            <UserName name={row.userName} />
                            {canEdit(row) ? (
                              <EditButton onClick={() => openEdit(row)} label={t("table.edit")} />
                            ) : null}
                          </div>
                        }
                        pay={recordPay(row)}
                        bonus={recordBonus(row)}
                        netProfit={netProfitOf(row)}
                        showPay={canSeePay(row)}
                        payEnabled={row.payEnabled}
                        payPaid={row.payPaid}
                        payToggle={isAdmin ? <PayPaidToggle row={row} t={t} /> : undefined}
                        bonusControl={isAdmin ? <PayBonusButton row={row} t={t} /> : undefined}
                        t={t}
                      />
                    ) : (
                      <UserName name={row.userName} />
                    )}
                    <div className="mt-2 flex flex-col gap-3 text-sm">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t("table.queso")}</p>
                        <ProductCell breakdown={row.queso} t={t} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t("table.yogurt")}</p>
                        <ProductCell breakdown={row.yogurt} t={t} />
                      </div>
                      {/* A loser's red background bleeds 8px past the column (-mx-2 px-2), like
                          the winner's green below, so the amounts stay aligned. */}
                      <div className={row.isDailyLoser ? `-mx-2 px-2 py-1 ${loserBackgroundClass(true)}` : ""}>
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t("table.milkMote")}</p>
                          <div className="text-amount whitespace-nowrap font-semibold tabular-nums">
                            {formatCurrency(row.milkMoteRevenue)}
                          </div>
                        </div>
                        {isAdmin ? <LossMargin lossMargin={row.lossMargin} /> : null}
                        </div>
                    </div>
                    {/* The winner's green background bleeds 8px past the column (-mx-2 px-2)
                        so its amounts stay aligned with the rows above. */}
                    <div
                      className={
                        row.isDailyWinner
                          ? "-mx-2 mt-2 rounded-md border-t border-foreground/10 bg-green-50 px-2 py-2 text-sm dark:bg-green-950/40"
                          : "mt-2 border-t border-foreground/10 pt-2 text-sm"
                      }
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-foreground/70">{t("saleRecords.totalRevenue")}</p>
                      <TotalRevenueCell row={row} t={t} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Pagination {...pager} t={t} />

      <dialog
        ref={dialogRef}
        {...backdropClose}
        className="vertical-scroll w-[calc(100%-1.5rem)] max-h-[min(90dvh,calc(var(--vv-height,100dvh)-1.5rem))] max-w-md overflow-y-auto rounded-2xl border border-foreground/10 bg-background p-4 text-foreground max-sm:mt-[calc(var(--vv-top,0px)+0.75rem)] max-sm:mb-auto sm:p-6"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold">
            {mode.type === "create" ? t("records.newRecord") : t("records.editRecord")}
          </h3>
          <button
            type="button"
            onClick={close}
            aria-label={t("records.close")}
            className="-mr-2 flex size-10 items-center justify-center rounded-lg text-xl leading-none text-foreground/60 hover:bg-foreground/10 hover:text-foreground"
          >
            ×
          </button>
        </div>
        {mode.type === "create" ? (
          <CreateRecordForm
            key={formKey}
            onSaved={close}
            onCancel={close}
            isAdmin={isAdmin}
            activeUsers={activeUsers}
            currentUserName={currentUserName}
            currentUserId={currentUserId}
            lastValues={newRecordDefaults(dailyRecords)}
            t={t}
          />
        ) : (
          <EditRecordForm
            key={formKey}
            record={mode.record}
            onSaved={close}
            onCancel={close}
            isAdmin={isAdmin}
            activeUsers={activeUsers}
            t={t}
          />
        )}
      </dialog>
    </section>
  );
}
