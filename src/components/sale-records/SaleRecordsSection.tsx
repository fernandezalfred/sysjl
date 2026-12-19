"use client";

import type { ReactNode } from "react";
import { formatCurrency } from "@/lib/money/pricing";
import {
  buildNetProfitAfterPayByDate,
  recordAdjustedRevenue,
  type UnitCosts,
  type GrainsDeductions,
} from "@/lib/money/revenue";
import { RecordsTable } from "@/components/sale-records/RecordsTable";
import { RecordsCards } from "@/components/sale-records/RecordsCards";
import type { DayGroup, RecordRowView } from "@/components/sale-records/RecordRowParts";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import type { DailyRecordRow } from "@/types/daily-records";
import { useGroupedPagination } from "@/hooks/usePagination";
import { Pagination } from "@/components/ui/Pagination";
import { RecordDialog, useRecordDialog } from "@/components/sale-records/RecordDialog";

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
  const dialog = useRecordDialog();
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

  const view: RecordRowView = { currentUserId, isAdmin, canEdit, onEdit: dialog.openEdit, netProfitOf, canSeePay, dayNetProfit, t };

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
            onClick={dialog.openCreate}
            className="min-h-10 rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background sm:min-h-0 sm:px-3"
          >
            {t("saleRecords.newRecord")}
          </button>
        ) : null}
      </div>
      {filter}

      <RecordsTable dayGroups={dayGroups} view={view} />
      <RecordsCards dayGroups={dayGroups} view={view} />

      <Pagination {...pager} t={t} />

      <RecordDialog
        state={dialog}
        dailyRecords={dailyRecords}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        isAdmin={isAdmin}
        activeUsers={activeUsers}
        t={t}
      />
    </section>
  );
}
