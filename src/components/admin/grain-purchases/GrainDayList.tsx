import { dayShadeClass } from "@/components/ui/day-shade";
import { formatCurrency } from "@/lib/money/pricing";
import { formatShortDate } from "@/lib/dates";
import { GRAINS, type GrainDay } from "@/lib/grain-days";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { GrainProduct } from "@/types/admin";
import { EditButton } from "@/components/ui/EditButton";

export const GRAIN_LABEL_KEYS: Record<GrainProduct, string> = {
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

interface GrainDayListProps {
  days: GrainDay[];
  onEdit: (day: GrainDay) => void;
  t: TranslateFn;
}

// The Grains history as a table (md and up).
export function GrainDaysTable({ days, onEdit: openEdit, t }: GrainDayListProps) {
  return (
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
  );
}

// The Grains history as cards (phones).
export function GrainDaysCards({ days, onEdit: openEdit, t }: GrainDayListProps) {
  return (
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
  );
}
