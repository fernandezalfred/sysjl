"use client";

import { useCallback, useState } from "react";
import { PayRulesForm } from "@/components/account/PayRulesForm";
import { PayRulesSummary } from "@/components/account/PayRulesSummary";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import type { SellerPayRules } from "@/lib/money/seller-pay";

interface PayRulesPanelProps {
  rules: SellerPayRules;
  // The company being edited; null (nothing to edit) for the super admin before any company exists.
  companyName: string | null;
  // Worker pay is off: the rules are shown dimmed.
  dimmed: boolean;
  locale: Locale;
}

// The pay rules, with an "Editar" button that swaps them for the form.
export function PayRulesPanel({ rules, companyName, dimmed, locale }: PayRulesPanelProps) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const [editing, setEditing] = useState(false);
  const stopEditing = useCallback(() => setEditing(false), []);

  if (editing && companyName !== null) {
    return <PayRulesForm rules={rules} companyName={companyName} onDone={stopEditing} t={t} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={`flex flex-col gap-4 ${dimmed ? "opacity-50" : ""}`}>
        <PayRulesSummary rules={rules} t={t} />
      </div>
      {companyName !== null ? (
        <div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="min-h-10 rounded-md border border-foreground/20 px-4 py-2 text-sm font-medium hover:bg-foreground/5"
          >
            {t("account.payEdit")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
