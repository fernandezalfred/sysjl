# Current Feature: Worker Pay Settings in Mi cuenta

## Status

In Progress

## Goals

### Part 1 — Show the pay rules (done, uncommitted)

- `/account` shows a "Configuración del pago a los trabajadores" card with the seller pay tiers, the rounding rule and worked examples, read from the `sellerPay` constants (`SELLER_PAY_RULES`, `sellerPayExamples`)
- Only `SUPER_ADMIN` and `ADMIN` see it (checked on the server); sellers get nothing

### Part 2 — Turn worker pay off for owner-run companies

- In the same card, an admin can switch "Pagar a los trabajadores" on / off for the company they act in (super admin: the company picked in the switcher). **On by default** for every company, existing ones included
- Change asks for confirmation (`confirmAlert`) and shows a `successToast`; a Server Action (`requireAdminAccess()`, company-scoped) saves it
- Per company: new optional `Company.payWorkers Boolean @default(true)` (missing = on), `npx prisma db push`
- **Only from now on**: each sale record snapshots whether it's paid when it's created (new optional `DailyWorkRecord.payEnabled`, missing on old records = paid). Records created while pay is off have Pago = 0; days from before keep their Pago, and what's owed stays owed. Turning pay back on affects only records created after that. Editing a record never changes its snapshot
- A record with no pay counts as Pago 0 everywhere pay is used:
  - Sale Records: no Pagar / Pagado pill, no Pago on the row; Neto − Pago = Neto (`UserCell`, `PayPaidToggle`)
  - Admin "Por pagar" and the seller pay bar (`src/app/(panel)/layout.tsx`): those days aren't owed, paid or counted
  - Day header Neto − Pago, Ingresos y egresos (`seller-comparison.ts`), Empresas' net profit after pay (`revenue.ts` / `company-summaries.ts`)
- While pay is off, the card says so and the tier rules are shown dimmed / marked as not applied
- `sellerPay` itself and its tiers don't change; the snapshot is applied by a small pure helper (e.g. `recordPay({ totalSold, payEnabled })`) used by every caller, unit tested
- Tests for the new action (admin only, company-scoped, boolean checked) and the helper; translations in es / en

## Notes

- From the requests: (1) "la configuración del pago a los trabajadores lo puedes mostrar en my account pero solo si es super admin o administrador"; (2) "sometimes only owner work like wife husband, in that case I should be able to disable employee payment, but by default set for employed"
- User chose: per company (not per user or per record), and only from now on (past records keep their pay)
- Pay amounts aren't stored on records (`sellerPay(totalSold)` is computed), so the "from now on" rule needs the per-record flag
- Pay advances (adelantos): left as they are; an admin can still add/settle them while pay is off
- Files computing pay today: `src/lib/money/seller-pay.ts`, `revenue.ts`, `seller-comparison.ts`, `src/app/(panel)/layout.tsx`, `src/components/sale-records/PayPaidToggle.tsx`, `UserCell.tsx`
