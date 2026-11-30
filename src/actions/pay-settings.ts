"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { authErrorState, requireAdminAccess } from "@/lib/auth/access";
import type { ActionState } from "@/types/actions";

// Admin only: turns worker pay on or off for the company the admin acts in (off for
// owner-run companies). Only sale records created afterwards follow it; each record
// keeps the choice it was created with.
export async function setCompanyPayWorkers(payWorkers: boolean): Promise<ActionState> {
  try {
    const access = await requireAdminAccess();
    if (typeof payWorkers !== "boolean") return { success: false, error: "Invalid input." };

    await prisma.company.update({ where: { id: access.companyId }, data: { payWorkers } });

    revalidatePath("/", "layout");
    return { success: true };
  } catch (error) {
    return authErrorState(error);
  }
}
