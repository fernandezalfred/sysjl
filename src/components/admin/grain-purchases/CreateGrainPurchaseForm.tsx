"use client";

import { useActionState, useEffect, useState } from "react";
import { createGrainPurchases } from "@/actions/stock-purchases";
import type { ActionState } from "@/types/actions";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { GrainProduct } from "@/types/admin";
import { useSubmitWithoutReset } from "@/hooks/useSubmitWithoutReset";
import { localizeError } from "@/lib/i18n/errors";
import { useSuccessToast } from "@/hooks/useSuccessToast";
import type { GrainCostMap } from "@/lib/grain-costs";
import { GRAINS } from "@/lib/grain-days";
import { BS_PER_VEHICLE, planVehicleGrains } from "@/lib/vehicle-grains";
import { useGrainQuantities, type GrainTexts } from "@/hooks/useGrainQuantities";
import { GrainQuantityFields, VehicleCountSelect } from "@/components/admin/grain-purchases/GrainQuantityFields";

const initialState: ActionState = { success: false };

// The quartillas worth `vehicles` × Bs 250 at the current prices; blank where a
// grain has no price yet (it can still be typed in by hand once it has one).
function quantitiesFor(vehicles: number, costs: GrainCostMap): GrainTexts {
  const plan = planVehicleGrains(vehicles, costs);
  const result: GrainTexts = { MAIZ_CASCARA: "", MAIZ_PELADO: "", HABA: "" };
  if (plan.ok) for (const p of plan.purchases) result[p.product] = String(p.quantity);
  return result;
}

interface CreateGrainPurchaseFormProps {
  // The current price per quartilla of each grain.
  costs: GrainCostMap;
  grainLabelKeys: Record<GrainProduct, string>;
  onSaved: () => void;
  onCancel: () => void;
  t: TranslateFn;
}

// A new grain purchase: pick how many vehicles went out and the three grains are
// filled in for Bs 250 per vehicle; each quantity can still be changed or cleared
// (a cleared grain isn't bought). Saves one purchase per grain, at today's prices.
export function CreateGrainPurchaseForm({ costs, grainLabelKeys, onSaved, onCancel, t }: CreateGrainPurchaseFormProps) {
  const [state, formAction, pending] = useActionState(createGrainPurchases, initialState);
  const handleSubmit = useSubmitWithoutReset(formAction);
  useSuccessToast(state, t("toast.purchaseCreated"));
  const [vehicles, setVehicles] = useState(1);
  const amounts = useGrainQuantities(quantitiesFor(1, costs));

  useEffect(() => {
    if (state.success) onSaved();
  }, [state, onSaved]);

  function changeVehicles(count: number) {
    setVehicles(count);
    amounts.replaceAll(quantitiesFor(count, costs));
  }

  const missingPrices = GRAINS.some((grain) => costs[grain] === null);

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <VehicleCountSelect value={vehicles} onChange={changeVehicles} t={t} />
        <p className="text-xs text-foreground/60">{t("vehicles.hint", { amount: BS_PER_VEHICLE })}</p>
        <p className="text-xs text-foreground/60">{t("purchase.blankHint")}</p>
        {missingPrices ? <p className="text-xs text-amber-700 dark:text-amber-400">{t("vehicles.noPrices")}</p> : null}
      </div>

      <GrainQuantityFields
        costs={costs}
        quartillas={amounts.quartillas}
        grams={amounts.grams}
        onQuartillas={amounts.changeQuartillas}
        onGrams={amounts.changeGrams}
        grainLabelKeys={grainLabelKeys}
        t={t}
      />

      {state.error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {localizeError(t, state.error)}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-4 py-2 text-sm font-medium text-foreground/70 hover:text-foreground"
        >
          {t("stock.cancel")}
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {pending ? t("stock.saving") : t("stock.save")}
        </button>
      </div>
    </form>
  );
}
