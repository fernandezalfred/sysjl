"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authErrorState, requireAdminAccess, requireCompanyAccess, type Access } from "@/lib/auth/access";
import { formatBusinessDateKey } from "@/lib/dates";
import { getCurrentProductPrices } from "@/lib/money/product-prices";
import { DEFAULT_PAY_RULES, sellerPay } from "@/lib/money/seller-pay";
import { repeatLastGrainDay } from "@/lib/repeat-grain-day";
import { NOT_SETTLED } from "@/lib/pay-advance-filters";
import { PAY_ENABLED, PAY_NOT_PAID } from "@/lib/pay-filters";
import { DATE_KEY, firstIssue, OBJECT_ID, objectIdSchema } from "@/lib/validation";
import type { ActionState } from "@/types/actions";

const baseQuantities = z.object({
  quesoTaken: z.coerce.number().int().min(0, "Cheese taken must be 0 or more."),
  quesoRemaining: z.coerce.number().int().min(0, "Cheese left must be 0 or more."),
  yogurtTaken: z.coerce.number().int().min(0, "Yogurt taken must be 0 or more."),
  yogurtRemaining: z.coerce.number().int().min(0, "Yogurt left must be 0 or more."),
  totalSold: z.coerce.number().int().min(0, "Total sold must be 0 or more."),
  // Milk taken that day and the price per liter it was bought at; liters × price is
  // deducted from Net profit. Required (0 allowed).
  milkLiters: z.coerce.number().int().min(0, "Milk liters must be 0 or more."),
  milkUnitCost: z.coerce.number().min(0, "Milk price per liter must be 0 or more."),
});

// The quantity fields every create/update form sends.
function readQuantities(formData: FormData) {
  return {
    quesoTaken: formData.get("quesoTaken"),
    quesoRemaining: formData.get("quesoRemaining"),
    yogurtTaken: formData.get("yogurtTaken"),
    yogurtRemaining: formData.get("yogurtRemaining"),
    totalSold: formData.get("totalSold"),
    milkLiters: formData.get("milkLiters"),
    milkUnitCost: formData.get("milkUnitCost"),
  };
}

type Quantities = z.infer<typeof baseQuantities>;

// What was left of a product can't be more than what was taken.
function withLeftNotOverTaken<T extends z.ZodType<Quantities>>(schema: T): T {
  return schema
    .refine((v) => v.quesoRemaining <= v.quesoTaken, {
      message: "Cheese left cannot exceed Cheese taken.",
      path: ["quesoRemaining"],
    })
    .refine((v) => v.yogurtRemaining <= v.yogurtTaken, {
      message: "Yogurt left cannot exceed Yogurt taken.",
      path: ["yogurtRemaining"],
    });
}

const recordIdSchema = objectIdSchema("Record not found.");

// A new record's date is stamped client-side with today (not typed). An edit can move
// the record to another day, never a future one (Bolivia business day).
const createSchema = withLeftNotOverTaken(baseQuantities.extend({ date: DATE_KEY }));
const updateSchema = withLeftNotOverTaken(
  baseQuantities.extend({
    recordId: recordIdSchema,
    date: DATE_KEY.refine((date) => date <= formatBusinessDateKey(new Date()), "Date can't be in the future."),
  }),
);

// Sale records show on /dashboard (charts, table and the day's pay).
function refreshSaleRecords() {
  revalidatePath("/dashboard");
}

function parseRecordDate(raw: string): Date {
  return new Date(`${raw}T00:00:00.000Z`);
}

type TargetUserResult = { userId: string } | { error: string };

// A seller records their own day; an admin picks any active user of the same company.
async function resolveTargetUserId(access: Access, formData: FormData): Promise<TargetUserResult> {
  if (!access.isAdmin) {
    return { userId: access.userId };
  }

  const raw = formData.get("userId");
  if (typeof raw !== "string" || raw.length === 0) {
    return { error: "Select a user." };
  }
  if (!OBJECT_ID.test(raw)) {
    return { error: "User not found." };
  }

  const target = await prisma.user.findUnique({ where: { id: raw } });
  if (!target || !target.isActive || target.companyId !== access.companyId) {
    return { error: "User not found." };
  }

  return { userId: target.id };
}

// The user an edited record ends up with: an admin can hand it to another active user of
// the company, unless its pay was already paid (that money went to the current user).
// Left as is for a seller, or when the user wasn't changed (who may be deactivated).
async function resolveEditedUserId(
  access: Access,
  record: { userId: string; payPaidAt: Date | null },
  formData: FormData,
): Promise<TargetUserResult> {
  const picked = formData.get("userId");
  if (!access.isAdmin || picked === null || picked === record.userId) {
    return { userId: record.userId };
  }
  if (record.payPaidAt) {
    return { error: "Can't change the user of a paid day." };
  }
  return resolveTargetUserId(access, formData);
}

// A record of the acting company, and the acting user's own unless they're an admin.
// Another company's record reads as not found.
function canChangeRecord(access: Access, record: { userId: string; companyId: string | null }): boolean {
  return record.companyId === access.companyId && (access.isAdmin || record.userId === access.userId);
}

// What a new record keeps from the company as it is right now. Sale price and purchase
// cost are snapshotted once — a later change never rewrites this record's revenue or
// Neto. Worker pay on or off and the pay rules too: a later change to either never
// rewrites this day's Pago.
async function recordSnapshot(companyId: string) {
  const [prices, company] = await Promise.all([
    getCurrentProductPrices(companyId),
    prisma.company.findUnique({ where: { id: companyId }, select: { payWorkers: true, payRules: true } }),
  ]);
  return {
    quesoSalePrice: prices.QUESO.salePrice,
    yogurtSalePrice: prices.YOGURT.salePrice,
    quesoPurchaseCost: prices.QUESO.purchaseCost,
    yogurtPurchaseCost: prices.YOGURT.purchaseCost,
    payEnabled: company?.payWorkers !== false,
    payRules: company?.payRules ?? DEFAULT_PAY_RULES,
  };
}

export async function createDailyWorkRecord(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const access = await requireCompanyAccess();

    const parsed = createSchema.safeParse({
      date: formData.get("date"),
      ...readQuantities(formData),
    });
    if (!parsed.success) {
      return { success: false, error: firstIssue(parsed.error) };
    }

    const targetUser = await resolveTargetUserId(access, formData);
    if ("error" in targetUser) {
      return { success: false, error: targetUser.error };
    }

    const userId = targetUser.userId;
    const date = parseRecordDate(parsed.data.date);

    const existing = await prisma.dailyWorkRecord.findUnique({ where: { userId_date: { userId, date } } });
    if (existing) {
      return { success: false, error: "You already have a record for this date." };
    }

    await prisma.dailyWorkRecord.create({
      data: {
        userId,
        companyId: access.companyId,
        date,
        quesoTaken: parsed.data.quesoTaken,
        quesoRemaining: parsed.data.quesoRemaining,
        yogurtTaken: parsed.data.yogurtTaken,
        yogurtRemaining: parsed.data.yogurtRemaining,
        totalSold: parsed.data.totalSold,
        milkLiters: parsed.data.milkLiters,
        milkUnitCost: parsed.data.milkUnitCost,
        ...(await recordSnapshot(access.companyId)),
      },
    });

    // The day's first sale brings in its grains: the last purchase day's grains are
    // copied into today (skipped when today already has grains).
    const grains = await repeatLastGrainDay(access.companyId, access.userId);
    if (grains.ok) revalidatePath("/admin/grains");

    refreshSaleRecords();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

export async function updateDailyWorkRecord(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const access = await requireCompanyAccess();

    const parsed = updateSchema.safeParse({
      recordId: formData.get("recordId"),
      date: formData.get("date") ?? "",
      ...readQuantities(formData),
    });
    if (!parsed.success) {
      return { success: false, error: firstIssue(parsed.error) };
    }

    const existing = await prisma.dailyWorkRecord.findUnique({ where: { id: parsed.data.recordId } });
    if (!existing || !canChangeRecord(access, existing)) {
      return { success: false, error: "Record not found." };
    }

    const owner = await resolveEditedUserId(access, existing, formData);
    if ("error" in owner) {
      return { success: false, error: owner.error };
    }
    const { userId } = owner;

    // One record per seller per day: moving it onto a day that seller already has is refused.
    const date = parseRecordDate(parsed.data.date);
    if (userId !== existing.userId || date.getTime() !== existing.date.getTime()) {
      const clash = await prisma.dailyWorkRecord.findUnique({
        where: { userId_date: { userId, date } },
      });
      if (clash) {
        return { success: false, error: "You already have a record for this date." };
      }
    }

    await prisma.dailyWorkRecord.update({
      where: { id: existing.id },
      data: {
        userId,
        date,
        quesoTaken: parsed.data.quesoTaken,
        quesoRemaining: parsed.data.quesoRemaining,
        yogurtTaken: parsed.data.yogurtTaken,
        yogurtRemaining: parsed.data.yogurtRemaining,
        totalSold: parsed.data.totalSold,
        milkLiters: parsed.data.milkLiters,
        milkUnitCost: parsed.data.milkUnitCost,
      },
    });

    refreshSaleRecords();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

export async function deleteDailyWorkRecord(recordId: string): Promise<ActionState> {
  try {
    const access = await requireCompanyAccess();
    if (!recordIdSchema.safeParse(recordId).success) {
      return { success: false, error: "Record not found." };
    }

    const existing = await prisma.dailyWorkRecord.findUnique({ where: { id: recordId } });
    if (!existing || !canChangeRecord(access, existing)) {
      return { success: false, error: "Record not found." };
    }

    await prisma.dailyWorkRecord.delete({ where: { id: existing.id } });

    refreshSaleRecords();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

// Admin only: marks a day's seller pay as paid (or undoes it). Display only — no
// amount changes, the Pago is just shown struck through and leaves the pending total.
export async function setRecordPayPaid(recordId: string, paid: boolean): Promise<ActionState> {
  try {
    const access = await requireAdminAccess();

    if (typeof paid !== "boolean") {
      return { success: false, error: "Invalid input." };
    }
    if (!recordIdSchema.safeParse(recordId).success) {
      return { success: false, error: "Record not found." };
    }

    const existing = await prisma.dailyWorkRecord.findUnique({ where: { id: recordId } });
    if (!existing || existing.companyId !== access.companyId) {
      return { success: false, error: "Record not found." };
    }
    if (existing.payEnabled === false) {
      return { success: false, error: "This day has no pay." };
    }

    await prisma.dailyWorkRecord.update({
      where: { id: existing.id },
      data: { payPaidAt: paid ? new Date() : null },
    });

    refreshSaleRecords();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

// The most an admin can add as one day's bonus (whole Bs).
const MAX_PAY_BONUS = 10000;

const payBonusSchema = z
  .number("Bonus must be a whole number of Bs.")
  .int("Bonus must be a whole number of Bs.")
  .max(MAX_PAY_BONUS, "Bonus is too large.");

// Admin only: sets the bonus added to one day's Pago (0 removes it; a negative amount is a
// discount, at most the day's pay). Not on a day with no pay, nor on one already marked
// paid (its paid amount would change).
export async function setRecordPayBonus(recordId: string, amount: number): Promise<ActionState> {
  try {
    const access = await requireAdminAccess();

    const parsed = payBonusSchema.safeParse(amount);
    if (!parsed.success) {
      return { success: false, error: firstIssue(parsed.error) };
    }
    if (!recordIdSchema.safeParse(recordId).success) {
      return { success: false, error: "Record not found." };
    }

    const existing = await prisma.dailyWorkRecord.findUnique({ where: { id: recordId } });
    if (!existing || existing.companyId !== access.companyId) {
      return { success: false, error: "Record not found." };
    }
    if (existing.payEnabled === false) {
      return { success: false, error: "This day has no pay." };
    }
    if (existing.payPaidAt) {
      return { success: false, error: "This day's pay is already paid." };
    }
    if (parsed.data < 0 && -parsed.data > sellerPay(existing.totalSold, existing.payRules ?? DEFAULT_PAY_RULES)) {
      return { success: false, error: "Discount can't be more than the day's pay." };
    }

    await prisma.dailyWorkRecord.update({
      where: { id: existing.id },
      data: { payBonus: parsed.data !== 0 ? parsed.data : null },
    });

    refreshPanel();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

const sellerIdSchema = objectIdSchema("User not found.");

// The "Por pagar" header is on every panel page, not only /dashboard.
function refreshPanel() {
  revalidatePath("/", "layout");
}

// Admin only: marks every unpaid day of one seller of the company as paid at once (the
// seller was paid everything they were owed). They all get the same payPaidAt, so
// undoLastPayment can put them back as unpaid together. The seller's listed advances
// are always taken off that payment: they're settled with the same timestamp, so
// undoing it brings them back too.
export async function payAllPendingForSeller(userId: string): Promise<ActionState> {
  try {
    const access = await requireAdminAccess();
    if (!sellerIdSchema.safeParse(userId).success) {
      return { success: false, error: "User not found." };
    }

    const paidAt = new Date();
    await prisma.dailyWorkRecord.updateMany({
      where: { companyId: access.companyId, userId, AND: [PAY_NOT_PAID, PAY_ENABLED] },
      data: { payPaidAt: paidAt },
    });
    await prisma.payAdvance.updateMany({
      where: { companyId: access.companyId, userId, AND: [NOT_SETTLED] },
      data: { settledAt: paidAt },
    });

    refreshPanel();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

// Admin only: undoes the seller's most recent payment (a "Pagar todo" or a single day:
// every day with the latest payPaidAt), so those days show as owed again. Only for a
// seller who is up to date; while something is owed, there's nothing to restore. Not
// once the seller was given an advance that isn't paid off yet.
export async function undoLastPayment(userId: string): Promise<ActionState> {
  try {
    const access = await requireAdminAccess();
    if (!sellerIdSchema.safeParse(userId).success) {
      return { success: false, error: "User not found." };
    }

    const owed = await prisma.dailyWorkRecord.count({
      where: { companyId: access.companyId, userId, AND: [PAY_NOT_PAID, PAY_ENABLED] },
    });
    if (owed > 0) {
      return { success: false, error: "Pay what's owed first." };
    }
    // An advance given since then (not paid off yet) closes that payment for good.
    const pendingAdvances = await prisma.payAdvance.count({
      where: { companyId: access.companyId, userId, AND: [NOT_SETTLED] },
    });
    if (pendingAdvances > 0) {
      return { success: false, error: "The seller has a pending advance." };
    }

    const last = await prisma.dailyWorkRecord.findFirst({
      where: { companyId: access.companyId, userId, payPaidAt: { not: null } },
      orderBy: { payPaidAt: "desc" },
      select: { payPaidAt: true },
    });
    if (!last?.payPaidAt) {
      return { success: false, error: "Nothing to undo." };
    }

    await prisma.dailyWorkRecord.updateMany({
      where: { companyId: access.companyId, userId, payPaidAt: last.payPaidAt },
      data: { payPaidAt: null },
    });
    // Advances paid off with that payment go back to the list.
    await prisma.payAdvance.updateMany({
      where: { companyId: access.companyId, userId, settledAt: last.payPaidAt },
      data: { settledAt: null },
    });

    refreshPanel();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}
