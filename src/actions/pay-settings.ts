"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authErrorState, requireAdminAccess } from "@/lib/auth/access";
import { firstIssue } from "@/lib/validation";
import type { ActionState } from "@/types/actions";

// The pay card is on Mi cuenta and pay shows on every panel page.
function refreshPanel() {
  revalidatePath("/", "layout");
}

// Admin only: turns worker pay on or off for the company the admin acts in (off for
// owner-run companies). Only sale records created afterwards follow it; each record
// keeps the choice it was created with.
export async function setCompanyPayWorkers(payWorkers: boolean): Promise<ActionState> {
  try {
    const access = await requireAdminAccess();
    if (typeof payWorkers !== "boolean") return { success: false, error: "Invalid input." };

    await prisma.company.update({ where: { id: access.companyId }, data: { payWorkers } });

    refreshPanel();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}

const MAX_BS = 1_000_000;

// A whole-Bs field of the form, at least `min`.
function wholeBs(min: number, minMessage: string) {
  return z.coerce
    .number({ error: "Pay values must be whole numbers." })
    .int("Pay values must be whole numbers.")
    .min(min, minMessage)
    .max(MAX_BS, "Pay value is too large.");
}

const payRulesSchema = z
  .object({
    basePay: wholeBs(0, "Base pay must be 0 or more."),
    baseThreshold: wholeBs(0, "Thresholds must be 0 or more."),
    highThreshold: wholeBs(0, "Thresholds must be 0 or more."),
    stepSales: wholeBs(1, "The step must be at least 1."),
    stepAmount: wholeBs(0, "Amounts per step must be 0 or more."),
    highStepAmount: wholeBs(0, "Amounts per step must be 0 or more."),
  })
  .refine((r) => r.highThreshold >= r.baseThreshold, {
    message: "The second tier can't start below the base threshold.",
    path: ["highThreshold"],
  });

// An empty field reads as missing, not as 0.
function field(formData: FormData, name: string): unknown {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() === "" ? undefined : value;
}

// Admin only: the pay rules of the company the admin acts in. Only sale records created
// afterwards use them; each record keeps the rules it was created with.
export async function setCompanyPayRules(_prevState: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const access = await requireAdminAccess();
    const parsed = payRulesSchema.safeParse({
      basePay: field(formData, "basePay"),
      baseThreshold: field(formData, "baseThreshold"),
      highThreshold: field(formData, "highThreshold"),
      stepSales: field(formData, "stepSales"),
      stepAmount: field(formData, "stepAmount"),
      highStepAmount: field(formData, "highStepAmount"),
    });
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };

    await prisma.company.update({ where: { id: access.companyId }, data: { payRules: parsed.data } });

    refreshPanel();
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}
