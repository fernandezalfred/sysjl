# Current Feature: Change the User When Editing a Sale Record

## Status

In Progress

## Goals

- An admin can change the user (seller) of a sale record from its edit form
- The new user must be an active user of the same company and have no record on that day
- A seller still can't change the user of their own record
- A day already paid keeps its user (the money was handed to that seller); undo the payment first

## Notes

- Prices, costs, pay rules and bonus snapshotted on the record stay with it; only the user changes
- A record of a deactivated user can still be edited without changing its user
