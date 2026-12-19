# SysJL

Daily sales and net profit tracker for a small dairy distribution business in Bolivia (Bs). Next.js 16 + React 19 + Prisma 6 on MongoDB + Auth.js v5 + Tailwind v4. UI in Spanish (default) and English. Multi-company: every query filters by `access.companyId` (`src/lib/auth/access.ts`).

## Always loaded

- @context/coding-standards.md
- @context/ai-interaction.md
- @context/current-feature.md

## Read on demand (only the part the task touches)

| File | Read it when |
| --- | --- |
| `context/project-overview.md` | Changing business rules: roles and access, money formulas (Neto, Pago, winner/loser), grains, the data model |
| `context/feature-map.md` | You need how an existing feature behaves in detail (search it for the feature's name) |
| `context/history.md` | You need why an earlier decision was made (search, don't read it whole) |

## Where things live

| Area | Files |
| --- | --- |
| Pages | `src/app/` (`(panel)/` = signed-in shell: `dashboard`, `notes`, `account`, `admin/{users,companies,finance,grains}`); landing `src/app/page.tsx` |
| Server Actions | `src/actions/*.ts` (one per feature, tests next to them) |
| Access | `src/proxy.ts`, `src/lib/auth/` (`access.ts`, `permissions.ts`, `claims.ts`) |
| Dashboard | `src/components/dashboard/DashboardPanel.tsx` (worker filter), `sale-records/`, `sales-charts/`, `admin/product-pricing/` |
| Money (pure, tested) | `src/lib/money/` (`revenue.ts` Neto, `seller-pay.ts` Pago, `seller-comparison.ts` finance, `pay-advances.ts`); rows + winner `src/lib/daily-records.ts`; seller view `src/lib/seller-view.ts` |
| Panel shell | `src/components/layout/` (`PanelShell`, `AdminPendingPay` "Por pagar", `advances/`, `SellerPayBar`) |
| Grains | `src/components/admin/grain-purchases/`, `src/actions/stock-purchases.ts`, `src/lib/{grain-days,vehicle-grains,grain-costs}.ts` |
| Notes | `src/components/notes/`, `src/actions/notes.ts`, `src/lib/notes.ts` |
| Shared | `src/lib/validation.ts` (Zod rules), `src/lib/alerts.ts` (popups), `src/lib/dates.ts` (Bolivia day), `src/lib/i18n/translations.ts`, `src/hooks/`, `src/components/ui/` |
| Data model | `prisma/schema.prisma` (`db push`, no migrations) |

## Working fast

- Start from the tables above and `grep`; open only the files the change touches. Don't read whole context files that aren't loaded.
- Copy the nearest existing pattern instead of designing a new one (e.g. a new modal → `useFormDialog`; a new action → an existing action in `src/actions/`).
- While iterating run only the affected tests (`npx vitest run <file>`) and `npx tsc --noEmit`; run the full `npm test`, `npm run lint` and `npm run build` once, before reporting done.
- After a feature: update the one line in the table above if a new area or path appeared, the feature's section in `context/feature-map.md`, and `project-overview.md` only if a business rule changed.
