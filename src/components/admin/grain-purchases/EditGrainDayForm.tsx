"use client";

import { useActionState, useEffect, useState } from "react";
import { deleteGrainDay, updateGrainDay } from "@/actions/stock-purchases";
import type { ActionState } from "@/types/actions";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { GrainProduct } from "@/types/admin";
import { useSubmitWithoutReset } from "@/hooks/useSubmitWithoutReset";
import { useSuccessToast } from "@/hooks/useSuccessToast";
import { localizeError } from "@/lib/i18n/errors";
import { confirmAlert, errorAlert, successToast } from "@/lib/alerts";
import { todayDateString } from "@/lib/dates";
import type { GrainCostMap } from "@/lib/grain-costs";
import { GRAINS, type GrainDay } from "@/lib/grain-days";
import { useGrainQuantities, type GrainTexts } from "@/hooks/useGrainQuantities";
import {
  GRAIN_INPUT_CLASS,
  GrainQuantityFields,
  VehicleCountSelect,
} from "@/components/admin/grain-purchases/GrainQuantityFields";

const initialState: ActionState = { success: false };

function textsOf(day: GrainDay): GrainTexts {
  const texts = {} as GrainTexts;
  for (const grain of GRAINS) texts[grain] = day.quantities[grain] > 0 ? String(day.quantities[grain]) : "";
  return texts;
}

interface EditGrainDayFormProps {
  day: GrainDay;
  // Today's price per quartilla, for a grain the day didn't have yet.
  currentCosts: GrainCostMap;
  grainLabelKeys: Record<GrainProduct, string>;
  onSaved: () => void;
  onCancel: () => void;
  t: TranslateFn;
}

// Edits a whole day of grains: its date, vehicles and each grain's quantity (blank or
// 0 removes it), or deletes the day. A grain already bought keeps that day's cost.
export function EditGrainDayForm({ day, currentCosts, grainLabelKeys, onSaved, onCancel, t }: EditGrainDayFormProps) {
  const [state, formAction, pending] = useActionState(updateGrainDay, initialState);
  const handleSubmit = useSubmitWithoutReset(formAction);
  useSuccessToast(state, t("toast.purchaseUpdated"));
  const [vehicles, setVehicles] = useState(day.vehicles);
  const amounts = useGrainQuantities(textsOf(day));
  const [isDeleting, setIsDeleting] = useState(false);

  const costs = {} as GrainCostMap;
  for (const grain of GRAINS) costs[grain] = day.unitCosts[grain] ?? currentCosts[grain];

  useEffect(() => {
    if (state.success) onSaved();
  }, [state, onSaved]);

  async function handleDelete() {
    if (!(await confirmAlert(t, t("grainDay.confirmDelete"), { danger: true }))) return;
    setIsDeleting(true);
    const result = await deleteGrainDay(day.date);
    if (result.success) {
      successToast(t("toast.purchaseDeleted"));
      onSaved();
      return;
    }
    errorAlert(t, localizeError(t, result.error ?? ""));
    setIsDeleting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="day" value={day.date} />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="grain-day-date" className="text-xs font-medium text-foreground/70">
            {t("records.date")}
          </label>
          <input
            id="grain-day-date"
            name="date"
            type="date"
            max={todayDateString()}
            required
            defaultValue={day.date}
            className={GRAIN_INPUT_CLASS}
          />
        </div>
        <div className="flex flex-col gap-1">
          <VehicleCountSelect value={vehicles} onChange={setVehicles} t={t} />
        </div>
      </div>
      <p className="text-xs text-foreground/60">{t("purchase.blankHint")}</p>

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

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleDelete}
          disabled={isDeleting}
          className="rounded-md px-4 py-2 text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-60 dark:text-red-400 dark:hover:text-red-300"
        >
          {isDeleting ? t("stock.deleting") : t("grainDay.delete")}
        </button>
        <div className="flex gap-2">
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
      </div>
    </form>
  );
}
