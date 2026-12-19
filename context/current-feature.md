# Current Feature: Project-wide Refactor

## Status

In Progress

## Goals

- No behavior change: same UI, same results; `npm test`, `npm run lint` and `npm run build` stay green
- Duplicated code: merge repeated logic and UI into shared helpers / components
- Long functions and files: split functions over ~50 lines and very large components into focused pieces (coding-standards.md)
- Dead code: remove unused exports, files, translation keys and imports
- Client/server lines: no client component imports a module that imports Prisma; pure logic lives in Prisma-free files

## Notes

- Requested by the user after the worker filter was merged; scope and "no behavior change" chosen by them
- Done in steps, each verified with tests, lint and typecheck
- Dead code: no unused functions, files or translation keys found (dynamic keys like `finance.scope.${view}` are used); ~30 exports used only in their own file made private
- Client/server: import-graph check found no client component reaching `src/lib/prisma.ts`
- Duplication merged: `useFormDialog` (4 modals), `actionErrorAlert` (14 call sites), `GranularityToggle` + `periodLabel` (3 charts), `PAY_SELECT` + `getPendingPayBySeller` (layout → `seller-pay-totals.ts`), `grainFields` / `refreshGrains` / `grainDayWrites` (stock-purchases), `recordSnapshot` (createDailyWorkRecord)
- Split: SaleRecordsSection (300 → 82 lines: RecordsTable, RecordsCards, RecordRowParts, RecordDialog), AdminPendingPay (207 → 100: PendingPayRow, PayAmount, PayIconButton, usePendingPayActions, useDismissOnOutside), GrainPurchasesSection (GrainDayList), NotesSection (NotesToolbar, useSlashFocus), UserTrendChart (TrendLegend), FinanceSection (FinanceToolbar), PanelShell (PhoneDrawer, SidebarFooter), buildDailyRecords (mergeProductRecords, withRevenue, dayStandings)
- Left as is: form components of 80–110 lines (mostly markup; splitting would move JSX without removing duplication)
