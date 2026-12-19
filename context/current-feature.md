# Current Feature: Filter the panel by worker

## Status

In Progress

## Goals

- On `/dashboard`, admins (and the super admin acting in a company) get a "Trabajador" filter: "Todos" (today's view, the default) plus each of the company's sellers
- Picking a worker shows that worker's details exactly as they see them when they sign in: only their records in the charts (sales per user, by product, trend) and in Sale Records, built the same way as the seller's own view (`recordsVisibleTo` + `toSellerView`: no purchase costs, no Neto / Neto − Pago, no winner/loser margins; won/lost the day stays)
- With a worker picked, their pay totals are shown too (Cobrado / Te falta cobrar / Ganancia total with day counts, as in `SellerPayBar`)
- The filter is server-side: the chosen worker travels in the URL (e.g. `?trabajador=<id>`), is validated with `objectIdSchema` and must be a user of `access.companyId`; an unknown, invalid or other company's id falls back to "Todos". Sellers never see the filter and a seller passing the param still sees only their own rows
- Choosing "Todos" brings back the full admin view
- Winner/loser of each day is still worked out against every seller before filtering (as today)
- New UI strings in `translations.ts` (es + en)
- Unit tests for any new pure helper (e.g. resolving the picked worker / building the filtered view)

## Notes

- Today the seller view is built in `src/app/(panel)/dashboard/page.tsx`: `recordsVisibleTo(data.dailyRecords, access.userId, isAdmin)` then `toSellerView` for non-admins. The filter reuses this with the picked worker's id instead of the admin's
- Seller pay totals come from `src/lib/money/seller-pay.ts`; the panel layout builds them for sellers (`SellerPayBar`)
- Inactive sellers with records: open question whether they appear in the list (proposed: yes, so past work can be checked)
- Open question: in the worker view, do admin actions stay (edit / delete record, Pagar toggle, bonus "+")? Proposed: read-only, exactly as the worker sees it, to keep "tal cual"; switch back to "Todos" to act
- Changed during implementation: the worker view is built in the browser (`DashboardPanel` + pure `workerView` in `src/lib/worker-filter.ts`) from the rows the admin already has, so switching chips is instant; `?trabajador=` (`history.replaceState`) only sets the starting chip after a reload. The filter is shown as chips ("Todos" + one per worker) in the Sale Records header. `recordsVisibleTo` / `toSellerView` moved to the Prisma-free `src/lib/seller-view.ts`
