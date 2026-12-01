"use client";

import { startTransition, useActionState, useEffect, useState, type FormEvent } from "react";
import { setCompanyPayRules } from "@/actions/pay-settings";
import { PayRulesSummary } from "@/components/account/PayRulesSummary";
import { confirmAlert } from "@/lib/alerts";
import { localizeError } from "@/lib/i18n/errors";
import { DEFAULT_PAY_RULES, parsePayRules, type SellerPayRules } from "@/lib/money/seller-pay";
import { useSuccessToast } from "@/hooks/useSuccessToast";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { ActionState } from "@/types/actions";

const initialState: ActionState = { success: false };

type Field = keyof SellerPayRules;
type Values = Record<Field, string>;

// The six values in three plain-language steps, in the order an admin thinks of them.
const SECTIONS: { title: string; hint: string; fields: { name: Field; label: string }[] }[] = [
  {
    title: "account.paySection1",
    hint: "account.paySection1Hint",
    fields: [
      { name: "basePay", label: "account.payFieldBasePay" },
      { name: "baseThreshold", label: "account.payFieldBaseThreshold" },
    ],
  },
  {
    title: "account.paySection2",
    hint: "account.paySection2Hint",
    fields: [
      { name: "stepSales", label: "account.payFieldStepSales" },
      { name: "stepAmount", label: "account.payFieldStepAmount" },
    ],
  },
  {
    title: "account.paySection3",
    hint: "account.paySection3Hint",
    fields: [
      { name: "highThreshold", label: "account.payFieldHighThreshold" },
      { name: "highStepAmount", label: "account.payFieldHighStepAmount" },
    ],
  },
];

function asText(rules: SellerPayRules): Values {
  return Object.fromEntries(Object.entries(rules).map(([k, v]) => [k, String(v)])) as Values;
}

interface PayRulesFormProps {
  rules: SellerPayRules;
  companyName: string;
  onDone: () => void;
  t: TranslateFn;
}

// Admins: edits the company's pay rules, with a live example of the typed values.
// Saving asks first, since only new sale records use them.
export function PayRulesForm({ rules, companyName, onDone, t }: PayRulesFormProps) {
  const [state, formAction, pending] = useActionState(setCompanyPayRules, initialState);
  const [values, setValues] = useState(() => asText(rules));
  const preview = parsePayRules(values);
  useSuccessToast(state, t("account.payRulesSaved"));

  useEffect(() => {
    if (state.success) onDone();
  }, [state, onDone]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (!(await confirmAlert(t, t("account.payConfirmSave", { company: companyName })))) return;
    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-xs text-foreground/70">{t("account.payEditHint")}</p>

      {SECTIONS.map((section) => (
        <fieldset key={section.title} className="flex flex-col gap-2 rounded-md border border-foreground/10 p-3">
          <legend className="px-1 text-sm font-semibold">{t(section.title)}</legend>
          <p className="text-xs text-foreground/70">{t(section.hint)}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {section.fields.map(({ name, label }) => (
              <div key={name} className="flex flex-col gap-1">
                <label htmlFor={`pay-${name}`} className="text-xs font-medium text-foreground/70">
                  {t(label)}
                </label>
                <input
                  id={`pay-${name}`}
                  name={name}
                  type="number"
                  inputMode="numeric"
                  required
                  min={name === "stepSales" ? 1 : 0}
                  step={1}
                  value={values[name]}
                  onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
                  className="rounded-md border border-foreground/20 bg-background px-3 py-2 text-base tabular-nums"
                />
              </div>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="flex flex-col gap-3 rounded-md bg-sky-500/10 p-3">
        <h3 className="text-sm font-semibold text-sky-800 dark:text-sky-300">{t("account.payPreview")}</h3>
        {preview ? (
          <PayRulesSummary rules={preview} t={t} />
        ) : (
          <p className="text-xs text-foreground/70">{t("account.payPreviewInvalid")}</p>
        )}
      </div>

      {state.error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {localizeError(t, state.error)}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="submit"
          disabled={pending}
          className="min-h-10 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {pending ? t("account.saving") : t("account.paySave")}
        </button>
        <button
          type="button"
          onClick={onDone}
          disabled={pending}
          className="min-h-10 rounded-md border border-foreground/20 px-4 py-2 text-sm font-medium disabled:opacity-60"
        >
          {t("account.payCancel")}
        </button>
        <button
          type="button"
          onClick={() => setValues(asText(DEFAULT_PAY_RULES))}
          disabled={pending}
          className="min-h-10 rounded-md px-2 py-2 text-sm font-medium text-sky-700 underline-offset-2 hover:underline disabled:opacity-60 sm:ml-auto dark:text-sky-400"
        >
          {t("account.payResetDefaults")}
        </button>
      </div>
    </form>
  );
}
