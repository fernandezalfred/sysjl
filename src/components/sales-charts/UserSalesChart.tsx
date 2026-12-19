"use client";

import { useState } from "react";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
  type ChartOptions,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { formatCurrency } from "@/lib/money/pricing";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import type { Granularity } from "@/lib/date-buckets";
import type { UserSalesPeriod } from "@/lib/sales-charts";
import { useIsDarkMode } from "@/hooks/useIsDarkMode";
import {
  CHART_COLORS,
  chartHeightClass,
  chartScrollFrameClass,
  periodLabel,
} from "@/components/sales-charts/chart-theme";
import { GranularityToggle } from "@/components/sales-charts/GranularityToggle";
import { horizontalBarLabels } from "@/components/sales-charts/chart-labels";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

interface UserSalesChartProps {
  periods: Record<Granularity, UserSalesPeriod>;
  locale: Locale;
}

// Two bars per user — Ventas and Vendidos + no vendidos (Bs) — in the selected
// day, its week, or its month. Each bar has the user's name and its amount written
// inside it; the legend names the two colors.
export function UserSalesChart({ periods, locale }: UserSalesChartProps) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const [granularity, setGranularity] = useState<Granularity>("day");
  const mode = useIsDarkMode() ? "dark" : "light";
  const { period, users } = periods[granularity];


  const options: ChartOptions<"bar"> = {
    indexAxis: "y",
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "top", labels: { color: CHART_COLORS.ink[mode], font: { size: 12 } } },
      tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.x ?? 0)}` } },
    },
    scales: {
      x: {
        beginAtZero: true,
        // Headroom past the longest bar in case its number goes outside it.
        grace: "15%",
        ticks: { color: CHART_COLORS.muted, font: { size: 12 } },
        grid: { color: CHART_COLORS.grid[mode] },
        border: { display: false },
      },
      y: {
        // User names are written inside the bars instead.
        ticks: { display: false },
        grid: { display: false },
        border: { color: CHART_COLORS.axis[mode] },
      },
    },
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <GranularityToggle value={granularity} onChange={setGranularity} t={t} />
        <p className="text-sm text-foreground/70">{periodLabel(period, granularity, locale, t)}</p>
      </div>

      <div className={chartScrollFrameClass(users.length * 2)}>
      <div className={chartHeightClass(users.length * 2)}>
        <Bar
          options={options}
          plugins={[horizontalBarLabels({ ink: CHART_COLORS.ink[mode], surface: CHART_COLORS.surface[mode] })]}
          aria-label={t("salesCharts.byUserTitle")}
          data={{
            labels: users.map((u) => u.userName),
            datasets: [
              {
                label: t("salesCharts.sales"),
                data: users.map((u) => u.total),
                backgroundColor: CHART_COLORS.userSales[mode],
                borderRadius: 4,
                maxBarThickness: 24,
              },
              {
                label: t("salesCharts.soldPlusUnsold"),
                data: users.map((u) => u.totalWithUnsold),
                backgroundColor: CHART_COLORS.userSalesWithUnsold[mode],
                borderRadius: 4,
                maxBarThickness: 24,
              },
            ],
          }}
        />
      </div>
      </div>
    </div>
  );
}
