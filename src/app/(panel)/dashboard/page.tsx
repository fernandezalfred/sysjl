import { Suspense } from "react";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requirePageAccess } from "@/lib/auth/access";
import { hasPermission } from "@/lib/auth/permissions";
import { getDailyRecordsData } from "@/lib/daily-records";
import { recordsVisibleTo, toSellerView } from "@/lib/seller-view";
import { getNetProfitInputs } from "@/lib/money/net-profit";
import { getCurrentProductPrices } from "@/lib/money/product-prices";
import { resolveWorkerFilter, workerFilterOptions, WORKER_FILTER_PARAM } from "@/lib/worker-filter";
import { getT } from "@/lib/i18n/server";
import { defaultT, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import { BUSINESS_TIME_ZONE } from "@/lib/dates";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { SetProductPriceForm } from "@/components/admin/product-pricing/SetProductPriceForm";
import { Skeleton } from "@/components/ui/Skeleton";
import { TableSkeleton } from "@/components/ui/TableSkeleton";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function Dashboard({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DashboardSkeleton t={defaultT} />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const [access, params] = await Promise.all([requirePageAccess(), searchParams]);
  const [data, activeUsers, { t, locale }] = await Promise.all([
    getDailyRecordsData(access.companyId),
    prisma.user.findMany({
      where: { companyId: access.companyId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    getT(),
  ]);

  const { isAdmin } = access;
  const canSetPrices = hasPermission(access, "PRICES");
  // An admin can pick one worker ("Trabajador" chips) to see the panel exactly as that
  // worker does; DashboardPanel builds that view in the browser from the admin's rows.
  // The URL's choice is only the starting chip. Sellers never get the filter.
  const workerOptions = isAdmin ? workerFilterOptions(data.dailyRecords, activeUsers) : [];
  const initialWorker = isAdmin ? resolveWorkerFilter(params[WORKER_FILTER_PARAM], workerOptions) : null;
  // A seller only sees their own records (charts and table). Filtered here, after the
  // day's winner/loser was worked out against every seller, so others' rows never
  // reach the browser.
  // Purchase costs and the winner's / loser's margins are admin only (toSellerView).
  const visibleRecords = recordsVisibleTo(data.dailyRecords, access.userId, isAdmin);
  const dailyRecords = isAdmin ? visibleRecords : toSellerView(visibleRecords);
  // Earned (profit) is cost/financial data per project-overview.md §3 — admin-only,
  // so the cost lookup and its use below are both gated on isAdmin.
  const [prices, netProfitInputs] = await Promise.all([
    canSetPrices ? getCurrentProductPrices(access.companyId) : null,
    isAdmin ? getNetProfitInputs(access.companyId) : null,
  ]);

  const unitCosts = netProfitInputs?.unitCosts ?? null;
  const deductions = netProfitInputs?.deductions ?? null;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t("header.dashboard")}</h1>
        <UpdatedAt iso={data.generatedAt} label={t("header.updated")} locale={locale} />
      </header>

      <DashboardPanel
        dailyRecords={dailyRecords}
        currentUserId={access.userId}
        currentUserName={access.userName}
        isAdmin={isAdmin}
        activeUsers={activeUsers}
        locale={locale}
        unitCosts={unitCosts}
        deductions={deductions}
        workerOptions={workerOptions}
        initialWorkerId={initialWorker?.id ?? null}
        adminOnly={
          prices ? (
            <section aria-labelledby="sale-prices-heading" className="flex flex-col gap-3">
              <h2
                id="sale-prices-heading"
                className="text-sm font-medium uppercase tracking-wide text-foreground/70"
              >
                {t("adminProducts.heading")}
              </h2>
              <p className="text-sm text-foreground/70">{t("adminProducts.subheading")}</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SetProductPriceForm
                  product="QUESO"
                  current={prices.QUESO}
                  locale={locale}
                />
                <SetProductPriceForm
                  product="YOGURT"
                  current={prices.YOGURT}
                  locale={locale}
                />
              </div>
            </section>
          ) : null
        }
      />
    </div>
  );
}

interface UpdatedAtProps {
  iso: string;
  label: string;
  locale: Locale;
}

// "● Actualizado · jue, 13 nov 2026 · 16:05", in Bolivia time whatever the
// server's own timezone (UTC on Vercel).
function UpdatedAt({ iso, label, locale }: UpdatedAtProps) {
  const date = new Date(iso);
  const intlLocale = locale === "es" ? "es-BO" : "en-US";
  const day = new Intl.DateTimeFormat(intlLocale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: BUSINESS_TIME_ZONE,
  }).format(date);
  const time = new Intl.DateTimeFormat(intlLocale, {
    hour: locale === "es" ? "2-digit" : "numeric",
    minute: "2-digit",
    hourCycle: locale === "es" ? "h23" : "h12",
    timeZone: BUSINESS_TIME_ZONE,
  }).format(date);

  return (
    <p className="inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-foreground/[0.04] px-3 py-1 text-xs text-foreground/70">
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      <span className="font-medium text-foreground/80">{label}</span>
      <span aria-hidden="true" className="text-foreground/30">·</span>
      <time dateTime={iso} className="tabular-nums">
        {day} · {time}
      </time>
    </p>
  );
}

function DashboardSkeleton({ t }: { t: TranslateFn }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-4 w-36" />
      </div>

      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-28" />
        <TableSkeleton rows={2} t={t} tableFrom="2xl" />
      </div>
    </div>
  );
}
