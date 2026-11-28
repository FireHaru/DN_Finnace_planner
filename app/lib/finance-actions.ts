"use server";

import { z } from "zod";
import { contributionSchema, idSchema, transactionSchema, wishlistSchema } from "@/lib/finance";
import {
  contributeToWishlist as contributeToWishlistForUser,
  deleteTransaction as deleteTransactionForUser,
  deleteWishlist as deleteWishlistForUser,
  requireUser,
  saveTransaction as saveTransactionForUser,
  saveWishlist as saveWishlistForUser,
} from "@/lib/dal";

export type FinanceActionResult<T> =
  | { success: true; data: T }
  | { success: false; message: string; fieldErrors?: Record<string, string[]> };

function validationFailure(error: z.ZodError): FinanceActionResult<never> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    fieldErrors[field] = [...(fieldErrors[field] ?? []), issue.message];
  }
  return {
    success: false,
    message: error.issues[0]?.message ?? "Vui lòng kiểm tra lại thông tin.",
    fieldErrors,
  };
}

function invalidId(message: string): FinanceActionResult<never> {
  return { success: false, message };
}

export async function saveTransactionAction(input: unknown, id?: string): Promise<FinanceActionResult<{ milestones: Awaited<ReturnType<typeof saveTransactionForUser>> }>> {
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  if (id && !idSchema.safeParse(id).success) return invalidId("Mã giao dịch không hợp lệ.");

  const user = await requireUser();
  const milestones = await saveTransactionForUser(user.id, parsed.data, id);
  return { success: true, data: { milestones } };
}

export async function deleteTransactionAction(id: string): Promise<FinanceActionResult<{ milestones: Awaited<ReturnType<typeof deleteTransactionForUser>> }>> {
  if (!idSchema.safeParse(id).success) return invalidId("Mã giao dịch không hợp lệ.");
  const user = await requireUser();
  const milestones = await deleteTransactionForUser(user.id, id);
  return { success: true, data: { milestones } };
}

export async function saveWishlistAction(input: unknown, id?: string): Promise<FinanceActionResult<null>> {
  const parsed = wishlistSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  if (id && !idSchema.safeParse(id).success) return invalidId("Mã mục tiêu không hợp lệ.");

  const user = await requireUser();
  await saveWishlistForUser(user.id, parsed.data, id);
  return { success: true, data: null };
}

export async function deleteWishlistAction(id: string): Promise<FinanceActionResult<null>> {
  if (!idSchema.safeParse(id).success) return invalidId("Mã mục tiêu không hợp lệ.");
  const user = await requireUser();
  await deleteWishlistForUser(user.id, id);
  return { success: true, data: null };
}

export async function contributeToWishlistAction(id: string, amount: unknown): Promise<FinanceActionResult<null>> {
  if (!idSchema.safeParse(id).success) return invalidId("Mã mục tiêu không hợp lệ.");
  const parsed = contributionSchema.safeParse({ amount });
  if (!parsed.success) return validationFailure(parsed.error);

  const user = await requireUser();
  await contributeToWishlistForUser(user.id, id, parsed.data.amount);
  return { success: true, data: null };
}
