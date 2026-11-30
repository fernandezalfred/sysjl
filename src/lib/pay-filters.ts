import type { Prisma } from "@prisma/client";

// Sale records that carry a Pago: only payEnabled false has none (unset or null on
// records created before the field existed, and those are paid).
export const PAY_ENABLED: Prisma.DailyWorkRecordWhereInput = {
  OR: [{ payEnabled: true }, { payEnabled: null }, { payEnabled: { isSet: false } }],
};

// Days whose Pago isn't marked paid yet: payPaidAt is usually unset, not null.
export const PAY_NOT_PAID: Prisma.DailyWorkRecordWhereInput = {
  OR: [{ payPaidAt: null }, { payPaidAt: { isSet: false } }],
};
