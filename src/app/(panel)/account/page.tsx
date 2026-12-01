import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getT } from "@/lib/i18n/server";
import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { SellerPayRulesCard } from "@/components/account/SellerPayRulesCard";
import { getAccess } from "@/lib/auth/access";
import { isAdminRole } from "@/lib/auth/permissions";
import { Skeleton } from "@/components/ui/Skeleton";

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <AccountContent />
    </Suspense>
  );
}

async function AccountContent() {
  await connection();
  const [session, { t, locale }] = await Promise.all([auth(), getT()]);
  const user = session?.user?.id
    ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true } })
    : null;
  // Pay rules are for admins and the super admin only; a seller's page doesn't render them.
  const showPayRules = session?.user?.role ? isAdminRole(session.user.role) : false;
  // The company they act in (the super admin's switcher choice), for the pay switch.
  const access = showPayRules ? await getAccess() : null;
  const companyRow = access
    ? await prisma.company.findUnique({ where: { id: access.companyId }, select: { name: true, payWorkers: true, payRules: true } })
    : null;
  // Unset on companies created before the switch existed: on.
  const company = companyRow
    ? { name: companyRow.name, payWorkers: companyRow.payWorkers !== false, payRules: companyRow.payRules }
    : null;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">{t("account.heading")}</h1>
        <p className="text-sm text-foreground/70">{t("account.subheading")}</p>
      </header>
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <ChangePasswordForm email={user?.email ?? ""} locale={locale} />
        {showPayRules ? <SellerPayRulesCard t={t} locale={locale} company={company} /> : null}
      </div>
    </div>
  );
}

function AccountSkeleton() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-72 w-full max-w-md" />
    </div>
  );
}
