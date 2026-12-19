import type { ReactNode } from "react";
import { formatCurrency } from "@/lib/money/pricing";
import { recordBonus, recordPay } from "@/lib/money/seller-pay";
import { LabeledAmount } from "@/components/sale-records/LabeledAmount";
import { UserCell } from "@/components/sale-records/UserCell";
import { PayBonusButton } from "@/components/sale-records/PayBonusButton";
import { PayPaidToggle } from "@/components/sale-records/PayPaidToggle";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { DailyRecordRow } from "@/types/daily-records";

// What the table and the card views need to draw a row for the current viewer.
export interface RecordRowView {
  currentUserId: string | null;
  isAdmin: boolean;
  canEdit: (row: DailyRecordRow) => boolean;
  onEdit: (row: DailyRecordRow) => void;
  // The record's Neto; null when the viewer may not see cost data.
  netProfitOf: (row: DailyRecordRow) => number | null;
  // Admins see every seller's pay; a seller only their own.
  canSeePay: (row: DailyRecordRow) => boolean;
  // The day header's "Neto − Pago" label (admins), or null.
  dayNetProfit: (date: string) => string | null;
  t: TranslateFn;
}

export interface DayGroup {
  date: string;
  rows: DailyRecordRow[];
}

export function UserName({ name }: { name: string }) {
  return <div className="text-sm font-medium break-words uppercase text-sky-700 dark:text-sky-400">{name}</div>;
}

// The User cell for a signed-in viewer (Neto − Pago for admins, Pago on a seller's own
// rows, the admin's pay controls); just the name for anyone else.
export function RecordUserCell({ row, name, view }: { row: DailyRecordRow; name: ReactNode; view: RecordRowView }) {
  const { t, isAdmin } = view;
  if (!view.currentUserId) return <UserName name={row.userName} />;
  return (
    <UserCell
      name={name}
      pay={recordPay(row)}
      bonus={recordBonus(row)}
      netProfit={view.netProfitOf(row)}
      showPay={view.canSeePay(row)}
      payEnabled={row.payEnabled}
      payPaid={row.payPaid}
      payToggle={isAdmin ? <PayPaidToggle row={row} t={t} /> : undefined}
      bonusControl={isAdmin ? <PayBonusButton row={row} t={t} /> : undefined}
      t={t}
    />
  );
}

export function TotalRevenueCell({ row, t }: { row: DailyRecordRow; t: TranslateFn }) {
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
