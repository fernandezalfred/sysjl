import { Fragment } from "react";
import { dayShadeClass } from "@/components/ui/day-shade";
import { LossMargin, loserBackgroundClass } from "@/components/sale-records/LossMargin";
import { ProductCell } from "@/components/sale-records/ProductCell";
import { DayHeaderButton } from "@/components/sale-records/DayHeaderButton";
import { EditButton } from "@/components/ui/EditButton";
import { formatCurrency } from "@/lib/money/pricing";
import { RecordUserCell, TotalRevenueCell, UserName, type DayGroup, type RecordRowView } from "@/components/sale-records/RecordRowParts";

interface RecordsTableProps {
  dayGroups: DayGroup[];
  view: RecordRowView;
}

// Sale Records as one table, grouped by day (wide sections).
export function RecordsTable({ dayGroups, view }: RecordsTableProps) {
  const { t, isAdmin, canEdit, onEdit: openEdit, dayNetProfit } = view;
  // Full table only when the section is at least 70rem (1120px) wide: six columns
  // kept on one line at the larger text sizes need about that much.
  return (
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
                    <RecordUserCell row={row} name={<UserName name={row.userName} />} view={view} />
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

  );
}
