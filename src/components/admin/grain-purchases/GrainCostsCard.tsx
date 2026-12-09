"use client";

import { useActionState, useEffect, useState } from "react";
import { setGrainCosts } from "@/actions/stock-purchases";
import type { ActionState } from "@/types/actions";
import type { TranslateFn } from "@/lib/i18n/translations";
import { formatGrainCost, type GrainCostMap } from "@/lib/grain-costs";
import type { GrainProduct } from "@/types/admin";
import { useSubmitWithoutReset } from "@/hooks/useSubmitWithoutReset";
import { useSuccessToast } from "@/hooks/useSuccessToast";
import { localizeError } from "@/lib/i18n/errors";

const initialState: ActionState = { success: false };
const GRAINS: GrainProduct[] = ["MAIZ_CASCARA", "MAIZ_PELADO", "HABA"];

interface GrainCostsCardProps {
  costs: GrainCostMap;
  grainLabelKeys: Record<GrainProduct, string>;
  t: TranslateFn;
}

// The price per quartilla of each grain, set once here: new purchases (by hand, by
// vehicles or copied from the last day) take it, so the table only shows totals.
export function GrainCostsCard({ costs, grainLabelKeys, t }: GrainCostsCardProps) {
  const [editing, setEditing] = useState(false);

  return (
    <section
      aria-labelledby="grain-costs-heading"
      className="flex flex-col gap-3 rounded-lg border border-foreground/10 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="grain-costs-heading" className="text-sm font-medium uppercase tracking-wide text-foreground/70">
            {t("grainCosts.heading")}
          </h2>
          <p className="text-xs text-foreground/60">{t("grainCosts.hint")}</p>
        </div>
        {editing ? null : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="min-h-10 rounded-md border border-foreground/20 px-3 py-1.5 text-sm font-medium sm:min-h-0"
          >
            {t("grainCosts.edit")}
          </button>
        )}
      </div>

      {editing ? (
        <GrainCostsForm costs={costs} grainLabelKeys={grainLabelKeys} onDone={() => setEditing(false)} t={t} />
      ) : (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {GRAINS.map((grain) => (
            <div key={grain} className="rounded-md bg-foreground/[0.04] px-3 py-2">
              <dt className="text-xs text-foreground/70">{t(grainLabelKeys[grain])}</dt>
              <dd className="text-lg font-semibold">
                {costs[grain] === null ? (
                  <span className="text-sm font-normal text-foreground/60">{t("grainCosts.notSet")}</span>
                ) : (
                  formatGrainCost(costs[grain])
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

interface GrainCostsFormProps {
  costs: GrainCostMap;
  grainLabelKeys: Record<GrainProduct, string>;
  onDone: () => void;
  t: TranslateFn;
}

function GrainCostsForm({ costs, grainLabelKeys, onDone, t }: GrainCostsFormProps) {
  const [state, formAction, pending] = useActionState(setGrainCosts, initialState);
  const handleSubmit = useSubmitWithoutReset(formAction);
  useSuccessToast(state, t("grainCosts.saved"));

  useEffect(() => {
    if (state.success) onDone();
  }, [state, onDone]);

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {GRAINS.map((grain) => (
          <div key={grain} className="flex flex-col gap-1">
            <label htmlFor={`grain-cost-${grain}`} className="text-xs font-medium text-foreground/70">
              {t(grainLabelKeys[grain])} (Bs)
            </label>
            <input
              id={`grain-cost-${grain}`}
              name={grain}
              type="number"
              min={0}
              step="0.01"
              required
              defaultValue={costs[grain] ?? undefined}
              className="rounded-md border border-foreground/20 bg-background px-3 py-2 text-base"
            />
          </div>
        ))}
      </div>

      {state.error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {localizeError(t, state.error)}
        </p>
      ) : null}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded-md px-4 py-2 text-sm font-medium text-foreground/70 hover:text-foreground"
        >
          {t("stock.cancel")}
        </button>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {pending ? t("stock.saving") : t("grainCosts.save")}
        </button>
      </div>
    </form>
  );
}
