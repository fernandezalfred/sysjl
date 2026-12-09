# Current Feature

Gastos de granos por vehículos

## Status

In Progress

## Goals

- On `/admin/grains`, "Nueva compra" picks how many vehicles went out (1–10) and fills in all three grains for Bs 250 per vehicle in total; each quantity can be changed or cleared, and the three are saved at once; each day's row shows "V2" next to its total cost (older days without a count: V1 under Bs 300 of grains, else V2)
- Split of the quartillas (not the money): Maíz con cáscara 60%, Maíz pelado 30%, Haba 10%; Haba is dearer, so its Bs are over half of Maíz pelado's
- Grain prices centralized: a "Precio por cuartilla" card at the top of Granos (`Company.grainCosts`, unset = last purchase cost); new purchases (by hand or copied) take it; the table and the forms no longer show or ask for the cost per quartilla
- Exact Bs total: quantities can have decimals (quartillas no longer whole numbers; `StockPurchase.quantity` becomes Float)
- Refused when a grain has no price
- Quantities typed in quartillas or grams (2700 g = 1 quartilla, grams shown as "2.700"); blank or 0 = that grain isn't bought
- History: one row per day (three grains' quartillas, total cost + V, registered by) with one edit button for the whole day (date, vehicles, quantities in quartillas/grams; delete day); a grain already bought keeps that day's cost, a new one takes today's price

## Notes

- Just another way to add grain expenses; works even if today already has grain purchases
- Pure logic (unit tested): `src/lib/vehicle-grains.ts` (split, V per day, grams), `src/lib/grain-days.ts` (rows per day, day edit plan), `src/lib/grain-costs.ts` (prices)
- Actions in `src/actions/stock-purchases.ts`: `createGrainPurchases`, `updateGrainDay`, `deleteGrainDay`, `setGrainCosts`; the per-purchase `updateStockPurchase` / `deleteStockPurchase` and their forms (`EditStockPurchaseForm`, `StockPurchaseFormFields`) were removed
- `StockPurchase.quantity` is Float and has `vehicles`; `Company.grainCosts`; no `db push` needed (MongoDB, optional fields)
