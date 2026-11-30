"use client";

import { useTransition } from "react";
import { setCompanyPayWorkers } from "@/actions/pay-settings";
import { confirmAlert, errorAlert, successToast } from "@/lib/alerts";
import { localizeError } from "@/lib/i18n/errors";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";

interface PayWorkersSwitchProps {
  payWorkers: boolean;
  companyName: string;
  locale: Locale;
}

// Admins: turns worker pay on / off for the company they act in, after confirming.
export function PayWorkersSwitch({ payWorkers, companyName, locale }: PayWorkersSwitchProps) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const [pending, startTransition] = useTransition();

  async function handleClick() {
    const next = !payWorkers;
    const question = t(next ? "account.confirmPayOn" : "account.confirmPayOff", { company: companyName });
    if (!(await confirmAlert(t, question, { danger: !next }))) return;

    startTransition(async () => {
      const result = await setCompanyPayWorkers(next);
      if (result.success) successToast(t(next ? "account.payWorkersTurnedOn" : "account.payWorkersTurnedOff"));
      else errorAlert(t, localizeError(t, result.error ?? ""));
    });
  }

  return (
    <div className="flex items-start justify-between gap-4 rounded-md border border-foreground/10 p-3">
      <div className="flex min-w-0 flex-col gap-1">
        <span id="pay-workers-label" className="text-sm font-medium">
          {t("account.payWorkers")}
        </span>
        <span className="text-xs text-foreground/70">{t("account.payWorkersHint")}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={payWorkers}
        aria-labelledby="pay-workers-label"
        onClick={handleClick}
        disabled={pending}
        className="flex min-h-10 shrink-0 items-center disabled:opacity-60"
      >
        <span
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            payWorkers ? "bg-emerald-600" : "bg-foreground/25"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
              payWorkers ? "translate-x-5.5" : "translate-x-0.5"
            }`}
          />
        </span>
      </button>
    </div>
  );
}
