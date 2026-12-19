"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authErrorState, NotAuthorizedError, requireAdminAccess } from "@/lib/auth/access";
import { businessDayBounds, formatBusinessDateKey, moveToBusinessDay } from "@/lib/dates";
import { GRAINS, planGrainDayUpdate, type GrainDayUpdatePlan } from "@/lib/grain-days";
import type { RepeatError } from "@/lib/repeat-purchases";
import { repeatLastGrainDay } from "@/lib/repeat-grain-day";
import { getGrainCosts } from "@/lib/money/grain-costs";
import { MAX_VEHICLES } from "@/lib/vehicle-grains";
import { GRAIN_COST_FIELDS } from "@/lib/grain-costs";
import type { GrainProduct } from "@/types/admin";
import { DATE_KEY, firstIssue } from "@/lib/validation";
import type { ActionState } from "@/types/actions";

// One quartilla quantity per grain; an empty field or 0 means that grain isn't bought.
const optionalQuantity = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.coerce
    .number()
    .min(0, "Quantity must be more than 0.")
    .optional()
    .transform((quantity) => (quantity === 0 ? undefined : quantity)),
);

const createSchema = z.object({
  vehicles: z.coerce
    .number()
    .int("Choose between 1 and 10 vehicles.")
    .min(1, "Choose between 1 and 10 vehicles.")
    .max(MAX_VEHICLES, "Choose between 1 and 10 vehicles."),
  MAIZ_CASCARA: optionalQuantity,
  MAIZ_PELADO: optionalQuantity,
  HABA: optionalQuantity,
});

// The vehicles and each grain's quantity, as the purchase forms send them.
function grainFields(formData: FormData) {
  return {
    vehicles: formData.get("vehicles"),
    MAIZ_CASCARA: formData.get("MAIZ_CASCARA") ?? "",
    MAIZ_PELADO: formData.get("MAIZ_PELADO") ?? "",
    HABA: formData.get("HABA") ?? "",
  };
}

// Grain costs feed the Grains page and every Neto on the dashboard.
function refreshGrains() {
  revalidatePath("/admin/grains");
  revalidatePath("/dashboard");
}

// Records today's purchase of one, two or all three grains at once (the form fills the
// quantities from the vehicles that went out). Each costs the grain's current price
// (set at the top of /admin/grains), snapshotted as its unitCost.
export async function createGrainPurchases(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  try {
    const access = await requireAdminAccess("GRAINS");

    const parsed = createSchema.safeParse({
      ...grainFields(formData),
    });
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };

    const { vehicles, ...quantities } = parsed.data;
    const items = (Object.entries(quantities) as [GrainProduct, number | undefined][]).filter(
      (entry): entry is [GrainProduct, number] => entry[1] !== undefined,
    );
    if (items.length === 0) return { success: false, error: "Enter the quantity of at least one grain." };

    const costs = await getGrainCosts(access.companyId);
    if (items.some(([product]) => costs[product] === null)) {
      return { success: false, error: "Set this grain's price first." };
    }

    // One shared instant marks the grains of this registration (see dayVehicles).
    const createdAt = new Date();
    await prisma.stockPurchase.createMany({
      data: items.map(([product, quantity]) => ({
        product,
        quantity,
        unitCost: costs[product] as number,
        vehicles,
        createdAt,
        companyId: access.companyId,
        createdById: access.userId,
      })),
    });

    refreshGrains();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

interface RepeatActionState {
  success: boolean;
  error?: RepeatError | "notAuthorized";
  count?: number;
}

// Copies every grain purchase from the most recent purchase day into today (same
// item, quantity and unit cost), so the admin doesn't re-enter an unchanged day by
// hand. Refuses if today already has purchases.
export async function repeatLastDayPurchases(): Promise<RepeatActionState> {
  try {
    const access = await requireAdminAccess("GRAINS");

    const plan = await repeatLastGrainDay(access.companyId, access.userId);
    if (!plan.ok) return { success: false, error: plan.reason };

    refreshGrains();
    return { success: true, count: plan.purchases.length };
  } catch (error) {
    if (error instanceof NotAuthorizedError) {
      return { success: false, error: "notAuthorized" };
    }
    throw error;
  }
}

// An empty field is missing, not 0.
const grainCostSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.coerce
    .number({ error: "Prices must be 0 or more." })
    .min(0, "Prices must be 0 or more.")
    .max(1_000_000, "Price is too large."),
);

// The company's price per quartilla of each grain. Only purchases added afterwards
// use it; each purchase keeps the cost it was bought at.
export async function setGrainCosts(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const access = await requireAdminAccess("GRAINS");
    const parsed = z
      .object({ MAIZ_CASCARA: grainCostSchema, MAIZ_PELADO: grainCostSchema, HABA: grainCostSchema })
      .safeParse({
        MAIZ_CASCARA: formData.get("MAIZ_CASCARA"),
        MAIZ_PELADO: formData.get("MAIZ_PELADO"),
        HABA: formData.get("HABA"),
      });
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };

    const grainCosts = Object.fromEntries(
      (Object.entries(parsed.data) as [GrainProduct, number][]).map(([product, cost]) => [
        GRAIN_COST_FIELDS[product],
        cost,
      ]),
    );
    await prisma.company.update({ where: { id: access.companyId }, data: { grainCosts } });

    revalidatePath("/admin/grains");
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

function grainDayWhere(companyId: string, day: string) {
  const { start, end } = businessDayBounds(day);
  return { companyId, product: { in: GRAINS }, createdAt: { gte: start, lt: end } };
}

const NOT_FUTURE = (date: string) => date <= formatBusinessDateKey(new Date());

const updateDaySchema = createSchema.extend({
  day: DATE_KEY,
  date: DATE_KEY.refine(NOT_FUTURE, "Date can't be in the future."),
});

interface GrainDayStamp {
  vehicles: number;
  createdAt: Date;
  companyId: string;
  createdById: string;
}

// The writes that leave a day as planned: only the steps with something to do, since
// MongoDB refuses a createMany of nothing.
function grainDayWrites(plan: Extract<GrainDayUpdatePlan, { ok: true }>, stamp: GrainDayStamp) {
  const { vehicles, createdAt, companyId } = stamp;
  return [
    ...plan.updates.map(({ id, quantity, unitCost }) =>
      prisma.stockPurchase.update({ where: { id }, data: { quantity, unitCost, vehicles, createdAt } }),
    ),
    ...(plan.deleteIds.length > 0 ? [prisma.stockPurchase.deleteMany({ where: { id: { in: plan.deleteIds }, companyId } })] : []),
    ...(plan.creates.length > 0
      ? [prisma.stockPurchase.createMany({ data: plan.creates.map((create) => ({ ...create, ...stamp })) })]
      : []),
  ];
}

// Edits a whole day of the Grains history at once: its date, vehicles and each
// grain's quartillas (blank or 0 removes that grain). Afterwards the day has one
// purchase per grain, all sharing one instant (one registration, see dayVehicles).
export async function updateGrainDay(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const access = await requireAdminAccess("GRAINS");
    const parsed = updateDaySchema.safeParse({
      day: formData.get("day"),
      date: formData.get("date"),
      ...grainFields(formData),
    });
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const { day, date, vehicles, ...entered } = parsed.data;
    const quantities = {
      MAIZ_CASCARA: entered.MAIZ_CASCARA ?? 0,
      MAIZ_PELADO: entered.MAIZ_PELADO ?? 0,
      HABA: entered.HABA ?? 0,
    };
    if (GRAINS.every((grain) => quantities[grain] === 0)) {
      return { success: false, error: "Enter the quantity of at least one grain." };
    }

    const rows = await prisma.stockPurchase.findMany({
      where: grainDayWhere(access.companyId, day),
      orderBy: { createdAt: "asc" },
      select: { id: true, product: true, quantity: true, unitCost: true, createdAt: true },
    });
    if (rows.length === 0) return { success: false, error: "Stock purchase not found." };
    if (date !== day && (await prisma.stockPurchase.count({ where: grainDayWhere(access.companyId, date) })) > 0) {
      return { success: false, error: "That day already has grain purchases." };
    }

    const plan = planGrainDayUpdate(
      rows.map((row) => ({ ...row, product: row.product as GrainProduct })),
      quantities,
      await getGrainCosts(access.companyId),
    );
    if (!plan.ok) return { success: false, error: "Set this grain's price first." };

    const createdAt = moveToBusinessDay(rows[0].createdAt, date);
    await prisma.$transaction(grainDayWrites(plan, { vehicles, createdAt, companyId: access.companyId, createdById: access.userId }));

    refreshGrains();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

// Deletes every grain purchase of a day of the Grains history.
export async function deleteGrainDay(day: string): Promise<ActionState> {
  try {
    const access = await requireAdminAccess("GRAINS");
    if (!DATE_KEY.safeParse(day).success) return { success: false, error: "Stock purchase not found." };

    const { count } = await prisma.stockPurchase.deleteMany({ where: grainDayWhere(access.companyId, day) });
    if (count === 0) return { success: false, error: "Stock purchase not found." };

    refreshGrains();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}
