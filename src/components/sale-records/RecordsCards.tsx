import { dayShadeClass } from "@/components/ui/day-shade";
import { LossMargin, loserBackgroundClass } from "@/components/sale-records/LossMargin";
import { ProductCell } from "@/components/sale-records/ProductCell";
import { DayHeaderButton } from "@/components/sale-records/DayHeaderButton";
import { EditButton } from "@/components/ui/EditButton";
import { formatCurrency } from "@/lib/money/pricing";
import { RecordUserCell, TotalRevenueCell, UserName, type DayGroup, type RecordRowView } from "@/components/sale-records/RecordRowParts";

interface RecordsCardsProps {
  dayGroups: DayGroup[];
  view: RecordRowView;
}

// Sale Records as cards, grouped by day (when the table doesn't fit).
export function RecordsCards({ dayGroups, view }: RecordsCardsProps) {
  const { t, isAdmin, canEdit, onEdit: openEdit, dayNetProfit } = view;
  // Cards when the table doesn't fit: one column, two once the section is 44rem
  // (704px) wide so each card still has ~350px.
  return (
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
                  <RecordUserCell row={row} name={
                        <div className="flex items-start gap-2">
                          <UserName name={row.userName} />
                          {canEdit(row) ? (
                            <EditButton onClick={() => openEdit(row)} label={t("table.edit")} />
                          ) : null}
                        </div>
                      } view={view} />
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

  );
}
