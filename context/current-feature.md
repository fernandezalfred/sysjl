# Current Feature

Descuento en el pago del día (bono negativo)

## Status

In Progress

## Goals

- In the bonus popup next to a day's Pago, the admin can type a negative number to discount that day's pay
- A discount can't be more than the day's pay (before the bonus); Pago never goes below 0
- Shown as a small red "−" mark ("Incluye un descuento de Bs N") instead of the violet gift

## Notes

- `setRecordPayBonus` accepts negative amounts; `recordBonus` / `recordPay` in `seller-pay.ts`
- `amountPrompt` gets `allowNegative`
