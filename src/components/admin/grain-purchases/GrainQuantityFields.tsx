"use client";

import type { TranslateFn } from "@/lib/i18n/translations";
import type { GrainProduct } from "@/types/admin";
import { formatCurrency } from "@/lib/money/pricing";
import { formatGrainCost, type GrainCostMap } from "@/lib/grain-costs";
import { GRAINS } from "@/lib/grain-days";
import { MAX_VEHICLES } from "@/lib/vehicle-grains";
import type { GrainTexts } from "@/hooks/useGrainQuantities";

export const GRAIN_INPUT_CLASS = "w-full rounded-md border border-foreground/20 bg-background px-3 py-2 text-base";
const VEHICLE_COUNTS = Array.from({ length: MAX_VEHICLES }, (_, i) => i + 1);

interface VehicleCountSelectProps {
  value: number;
  onChange: (count: number) => void;
  t: TranslateFn;
}

// "Vehículos que salieron": 1 to 10, sent as `vehicles`.
export function VehicleCountSelect({ value, onChange, t }: VehicleCountSelectProps) {
  return (
    <>
      <label htmlFor="vehicle-count" className="text-xs font-medium text-foreground/70">
        {t("vehicles.count")}
      </label>
      <select
        id="vehicle-count"
        name="vehicles"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className={GRAIN_INPUT_CLASS}
      >
        {VEHICLE_COUNTS.map((count) => (
          <option key={count} value={count}>
            {count === 1 ? t("vehicles.optionOne") : t("vehicles.option", { count })}
          </option>
        ))}
      </select>
    </>
  );
}

interface GrainQuantityFieldsProps {
  // The price per quartilla shown and used for the Bs of each grain; a grain without
  // one can't be entered.
  costs: GrainCostMap;
  quartillas: GrainTexts;
  grams: GrainTexts;
  onQuartillas: (grain: GrainProduct, value: string) => void;
  onGrams: (grain: GrainProduct, value: string) => void;
  grainLabelKeys: Record<GrainProduct, string>;
  t: TranslateFn;
}

// The three grains, each in quartillas (sent, named after the grain) or grams, with
// its Bs and the total.
export function GrainQuantityFields({
  costs,
  quartillas,
  grams,
  onQuartillas,
  onGrams,
  grainLabelKeys,
  t,
}: GrainQuantityFieldsProps) {
  const amountOf = (grain: GrainProduct) => (Number(quartillas[grain]) || 0) * (costs[grain] ?? 0);
  const total = GRAINS.reduce((sum, grain) => sum + amountOf(grain), 0);

  return (
    <div className="flex flex-col gap-2">
      {GRAINS.map((grain) => {
        const cost = costs[grain];
        return (
          <fieldset key={grain} disabled={cost === null} className="flex flex-col gap-1">
            <legend className="text-sm font-medium">
              {t(grainLabelKeys[grain])}
              <span className="block text-xs font-normal text-foreground/60">
                {cost === null
                  ? t("grainCosts.notSet")
                  : `${t("grainCosts.perQuartilla", { cost: formatGrainCost(cost) })} · ${formatCurrency(amountOf(grain))}`}
              </span>
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5 text-xs text-foreground/70">
                {t("purchase.quartillas")}
                <input
                  name={grain}
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={quartillas[grain]}
                  onChange={(event) => onQuartillas(grain, event.target.value)}
                  className={GRAIN_INPUT_CLASS}
                />
              </label>
              <label className="flex flex-col gap-0.5 text-xs text-foreground/70">
                {t("purchase.grams")}
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={grams[grain]}
                  onChange={(event) => onGrams(grain, event.target.value)}
                  className={GRAIN_INPUT_CLASS}
                />
              </label>
            </div>
          </fieldset>
        );
      })}
      <p className="flex justify-between border-t border-foreground/10 pt-2 text-sm font-semibold">
        <span>{t("stock.totalCost")}</span>
        <span>{formatCurrency(total)}</span>
      </p>
    </div>
  );
}
