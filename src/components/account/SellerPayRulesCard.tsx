import { DEFAULT_PAY_RULES, type SellerPayRules } from "@/lib/money/seller-pay";
import type { Locale, TranslateFn } from "@/lib/i18n/translations";
import { PayRulesPanel } from "@/components/account/PayRulesPanel";
import { PayWorkersSwitch } from "@/components/account/PayWorkersSwitch";

interface SellerPayRulesCardProps {
  t: TranslateFn;
  locale: Locale;
  // The company the admin acts in; null for the super admin before any company exists
  // (the default rules are shown, with nothing to edit).
  company: { name: string; payWorkers: boolean; payRules: SellerPayRules | null } | null;
}

// The company's seller pay rules (editable) and its worker pay switch (admins only; the
// page decides who sees it). With pay off, the rules are dimmed: new records get no Pago.
export function SellerPayRulesCard({ t, locale, company }: SellerPayRulesCardProps) {
  const payOff = company?.payWorkers === false;

  return (
    <section className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-foreground/10 p-4">
      <header className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">{t("account.payHeading")}</h2>
        <p className="text-xs text-foreground/70">{t("account.payIntro")}</p>
      </header>

      {company ? <PayWorkersSwitch payWorkers={company.payWorkers} companyName={company.name} locale={locale} /> : null}
      {payOff ? (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          {t("account.payWorkersOff")}
        </p>
      ) : null}

      <PayRulesPanel
        rules={company?.payRules ?? DEFAULT_PAY_RULES}
        companyName={company?.name ?? null}
        dimmed={payOff}
        locale={locale}
      />
    </section>
  );
}
