"use server";

import { z } from "zod";
import {
  budgetSchema,
  contributionSchema,
  idSchema,
  recurringTransactionSchema,
  transactionSchema,
  wishlistSchema,
} from "@/lib/finance";
import {
  contributeToWishlist as contributeToWishlistForUser,
  deleteBudget as deleteBudgetForUser,
  deleteTransaction as deleteTransactionForUser,
  deleteRecurringTransaction as deleteRecurringTransactionForUser,
  deleteWishlist as deleteWishlistForUser,
  generateDueRecurringTransactions,
  listBudgetsForUser,
  listRecurringTransactionsForUser,
  requireUser,
  saveTransaction as saveTransactionForUser,
  saveBudget as saveBudgetForUser,
  saveRecurringTransaction as saveRecurringTransactionForUser,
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

const settingsIdSchema = z.string().min(1).max(32);

export async function getBudgetSettingsAction() {
  const user = await requireUser();
  const [budgets, recurringTransactions] = await Promise.all([
    listBudgetsForUser(user.id),
    listRecurringTransactionsForUser(user.id),
  ]);
  return { budgets, recurringTransactions };
}

export async function getBudgetsAction() {
  const user = await requireUser();
  return listBudgetsForUser(user.id);
}

export async function saveBudgetAction(input: unknown, id?: string): Promise<FinanceActionResult<null>> {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  if (id && !settingsIdSchema.safeParse(id).success) return invalidId("Mã ngân sách không hợp lệ.");
  const user = await requireUser();
  await saveBudgetForUser(user.id, parsed.data, id);
  return { success: true, data: null };
}

export async function deleteBudgetAction(id: string): Promise<FinanceActionResult<null>> {
  if (!settingsIdSchema.safeParse(id).success) return invalidId("Mã ngân sách không hợp lệ.");
  const user = await requireUser();
  await deleteBudgetForUser(user.id, id);
  return { success: true, data: null };
}

export async function saveRecurringTransactionAction(input: unknown): Promise<FinanceActionResult<Awaited<ReturnType<typeof generateDueRecurringTransactions>>>> {
  const parsed = recurringTransactionSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error);
  const user = await requireUser();
  await saveRecurringTransactionForUser(user.id, parsed.data);
  const result = await generateDueRecurringTransactions(user.id);
  return { success: true, data: result };
}

export async function deleteRecurringTransactionAction(id: string): Promise<FinanceActionResult<null>> {
  if (!settingsIdSchema.safeParse(id).success) return invalidId("Mã giao dịch định kỳ không hợp lệ.");
  const user = await requireUser();
  await deleteRecurringTransactionForUser(user.id, id);
  return { success: true, data: null };
}

export async function syncRecurringTransactionsAction(): Promise<FinanceActionResult<Awaited<ReturnType<typeof generateDueRecurringTransactions>>>> {
  const user = await requireUser();
  const result = await generateDueRecurringTransactions(user.id);
  return { success: true, data: result };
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

export async function contributeToWishlistAction(id: string, amount: unknown): Promise<FinanceActionResult<Awaited<ReturnType<typeof contributeToWishlistForUser>>>> {
  if (!idSchema.safeParse(id).success) return invalidId("Mã mục tiêu không hợp lệ.");
  const parsed = contributionSchema.safeParse({ amount });
  if (!parsed.success) return validationFailure(parsed.error);

  const user = await requireUser();
  const milestones = await contributeToWishlistForUser(user.id, id, parsed.data.amount);
  return { success: true, data: milestones };
}
