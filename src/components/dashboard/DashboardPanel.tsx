"use client";

import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import { latestWorkDay } from "@/lib/sales-charts";
import { WORKER_FILTER_PARAM, workerView, type WorkerOption } from "@/lib/worker-filter";
import type { UnitCosts, GrainsDeductions } from "@/lib/money/revenue";
import type { DailyRecordRow } from "@/types/daily-records";
import { SalesChartsSection } from "@/components/sales-charts/SalesChartsSection";
import { SelectedDayProvider } from "@/components/sales-charts/SelectedDayProvider";
import { SaleRecordsSection } from "@/components/sale-records/SaleRecordsSection";
import { WorkerFilter } from "@/components/sale-records/WorkerFilter";
import { SellerPayBar } from "@/components/layout/SellerPayBar";

interface DashboardPanelProps {
  // The rows the viewer may see: every row for an admin, their own (seller view) for a seller.
  dailyRecords: DailyRecordRow[];
  currentUserId: string | null;
  currentUserName: string | null;
  isAdmin: boolean;
  activeUsers: { id: string; name: string }[];
  locale: Locale;
  unitCosts: UnitCosts | null;
  deductions: GrainsDeductions | null;
  // Admins: the "Trabajador" chips; empty for sellers.
  workerOptions: WorkerOption[];
  initialWorkerId: string | null;
  // Shown only in the full admin view (e.g. Prices & Costs).
  adminOnly?: ReactNode;
}

// Charts + Sale Records. An admin can pick a worker to see the panel as that worker does;
// the admin already has every row, so the switch happens in the browser, right away,
// and the URL keeps the choice for a reload or a shared link.
export function DashboardPanel({ dailyRecords, workerOptions, initialWorkerId, adminOnly, ...props }: DashboardPanelProps) {
  const t: TranslateFn = (key, vars) => translate(props.locale, key, vars);
  const [workerId, setWorkerId] = useState(initialWorkerId);
  // The chips answer at once; the tables and charts follow without blocking them.
  const shownId = useDeferredValue(workerId);
  const worker = workerOptions.find((option) => option.id === shownId) ?? null;
  const view = useMemo(() => (worker ? workerView(dailyRecords, worker.id) : null), [dailyRecords, worker]);
  const records = view?.records ?? dailyRecords;

  function pick(id: string | null) {
    setWorkerId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set(WORKER_FILTER_PARAM, id);
    else url.searchParams.delete(WORKER_FILTER_PARAM);
    window.history.replaceState(null, "", url);
  }

  const filter = props.isAdmin ? (
    <div className={`flex flex-col gap-3 transition-opacity ${shownId !== workerId ? "opacity-60" : ""}`}>
      <WorkerFilter options={workerOptions} selectedId={workerId} onPick={pick} locale={props.locale} />
      {worker && view ? (
        <>
          <p className="text-sm text-foreground/70">{t("workerFilter.viewing", { name: worker.name })}</p>
          <SellerPayBar totals={view.pay} t={t} />
        </>
      ) : null}
    </div>
  ) : null;

  return (
    <SelectedDayProvider key={worker?.id ?? "all"} defaultDay={latestWorkDay(records)}>
      <SalesChartsSection dailyRecords={records} locale={props.locale} />
      <SaleRecordsSection
        {...props}
        dailyRecords={records}
        currentUserId={worker?.id ?? props.currentUserId}
        currentUserName={worker?.name ?? props.currentUserName}
        isAdmin={props.isAdmin && !worker}
        unitCosts={worker ? null : props.unitCosts}
        deductions={worker ? null : props.deductions}
        readOnly={Boolean(worker)}
        filter={filter}
      />
      {worker ? null : adminOnly}
    </SelectedDayProvider>
  );
}
