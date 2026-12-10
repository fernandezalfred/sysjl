# Current Feature

Neto: each vehicle's grains = the day's grain cost ÷ the day's vehicles (V)

## Status

In Progress

## Goals

- Each vehicle's Neto (white figure under the seller's name) = Queso sold × (sale − purchase) + Yogurt sold × (sale − purchase) + Leche y Mote − milk liters × price per liter − the day's grain cost ÷ V (the "V3" on the Grains page → / 3)
- The day header keeps summing Neto − Pago of the day's vehicles
- Same everywhere (Ingresos y egresos, Empresas), since they sum the vehicles' Neto

## Notes

- Before: the day's grains were divided by how many sale records that day had, each share rounded (`buildGrainsShareByDate`), so it didn't match the V on Granos
- A first try subtracted the grains once from the day's total instead; the user rejected it ("no cuadra")
