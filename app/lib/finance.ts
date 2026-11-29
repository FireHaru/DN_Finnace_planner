import { z } from "zod";

export const CATEGORIES = [
  "FOOD",
  "TRANSPORT",
  "ENTERTAINMENT",
  "SHOPPING",
  "BILLS",
  "SALARY",
  "INVESTMENT",
  "OTHER",
] as const;
export type Category = (typeof CATEGORIES)[number];
export const EXPENSE_CATEGORIES = CATEGORIES.filter((category) => category !== "SALARY") as Exclude<Category, "SALARY">[];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type TxType = "INCOME" | "EXPENSE";

export const CATEGORY_LABEL: Record<Category, string> = {
  FOOD: "Ăn uống",
  TRANSPORT: "Di chuyển",
  ENTERTAINMENT: "Giải trí",
  SHOPPING: "Mua sắm",
  BILLS: "Hoá đơn",
  SALARY: "Lương",
  INVESTMENT: "Đầu tư",
  OTHER: "Khác",
};

export const WISH_CATEGORIES = [
  "FOOD",
  "TRAVEL",
  "HOUSEHOLD",
  "TECHNOLOGY",
  "FASHION",
  "HEALTH",
  "EDUCATION",
  "ENTERTAINMENT",
  "OTHER",
] as const;
export type WishCategory = (typeof WISH_CATEGORIES)[number];
export type Priority = "LOW" | "MEDIUM" | "HIGH";

export const WISH_CATEGORY_LABEL: Record<WishCategory, string> = {
  FOOD: "Ăn uống",
  TRAVEL: "Du lịch",
  HOUSEHOLD: "Đồ dùng",
  TECHNOLOGY: "Công nghệ",
  FASHION: "Thời trang",
  HEALTH: "Sức khoẻ",
  EDUCATION: "Học tập",
  ENTERTAINMENT: "Giải trí",
  OTHER: "Khác",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  HIGH: "Ưu tiên cao",
  MEDIUM: "Ưu tiên vừa",
  LOW: "Ưu tiên thấp",
};

export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  description: string;
  category: Category;
  date: string;
}

export interface WishlistItem {
  id: string;
  name: string;
  cost: number;
  savedAmount: number;
  priority: Priority;
  category: WishCategory;
  notified: number[];
  deadline: string | null;
}

export interface BudgetItem {
  id: string;
  category: ExpenseCategory;
  monthlyLimit: number;
}

export interface RecurringTransactionItem {
  id: string;
  type: TxType;
  amount: number;
  description: string;
  category: Category;
  dayOfMonth: number;
  startDate: string;
  active: boolean;
}

export type BudgetAlertLevel = "normal" | "warning" | "exceeded";

export function budgetUsagePercent(spent: number, monthlyLimit: number) {
  return monthlyLimit > 0 ? Math.max(0, (spent / monthlyLimit) * 100) : 0;
}

export function budgetAlertLevel(spent: number, monthlyLimit: number): BudgetAlertLevel {
  const percent = budgetUsagePercent(spent, monthlyLimit);
  return percent >= 100 ? "exceeded" : percent >= 80 ? "warning" : "normal";
}

export function monthlyOccurrenceDate(month: Date, dayOfMonth: number, startDate: Date) {
  const lastDay = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const scheduled = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), Math.min(dayOfMonth, lastDay)));
  return scheduled < startDate ? startDate : scheduled;
}

export const SAVINGS_MILESTONES = [50, 75, 100] as const;
export type SavingsMilestone = (typeof SAVINGS_MILESTONES)[number];
export interface MilestoneNotice {
  name: string;
  milestone: SavingsMilestone;
}

const moneySchema = z.coerce.number().int("Số tiền phải là số nguyên").positive("Số tiền phải lớn hơn 0").safe();

export const transactionSchema = z.object({
  amount: moneySchema,
  description: z.string().trim().min(1, "Mô tả không được để trống").max(120, "Tối đa 120 ký tự"),
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.enum(CATEGORIES),
  date: z.iso.date("Ngày không hợp lệ"),
});

export const wishlistSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên mục tiêu").max(80, "Tối đa 80 ký tự"),
  cost: moneySchema,
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
  category: z.enum(WISH_CATEGORIES),
  deadline: z.iso.date().refine((value) => value >= localDateInputValue(), "Hạn chót phải từ hôm nay trở đi"),
});

export const contributionSchema = z.object({
  amount: moneySchema,
});

export const budgetSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  monthlyLimit: moneySchema,
});

export const recurringTransactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: moneySchema,
  description: z.string().trim().min(1, "Mô tả không được để trống").max(120, "Tối đa 120 ký tự"),
  category: z.enum(CATEGORIES),
  dayOfMonth: z.coerce.number().int().min(1).max(31),
  startDate: z.iso.date("Ngày bắt đầu không hợp lệ"),
});

export const idSchema = z.uuid();

export function formatVND(amount: number) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatMoneyInput(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function moneyInputValue(value: string) {
  return value.replace(/\D/g, "");
}

export function balanceOf(transactions: Transaction[]) {
  return transactions.reduce(
    (balance, transaction) => balance + (transaction.type === "INCOME" ? transaction.amount : -transaction.amount),
    0,
  );
}

export function availableBalanceOf(transactions: Transaction[], wishlist: Pick<WishlistItem, "savedAmount">[]) {
  return balanceOf(transactions) - wishlist.reduce((total, wish) => total + wish.savedAmount, 0);
}

export function progressPercent(balance: number, cost: number) {
  if (cost <= 0) return 0;
  return Math.min(100, Math.max(0, (balance / cost) * 100));
}

export function newlyReachedMilestones(
  previousBalance: number,
  balance: number,
  cost: number,
  alreadyNotified: number[] = [],
): SavingsMilestone[] {
  if (cost <= 0 || balance <= previousBalance) return [];

  return SAVINGS_MILESTONES.filter((milestone) => {
    const threshold = (cost * milestone) / 100;
    return previousBalance < threshold && balance >= threshold && !alreadyNotified.includes(milestone);
  });
}

export function monthlySavingNeeded(cost: number, savedAmount: number, deadline: string, now = new Date()) {
  const dueDate = new Date(`${deadline}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (Number.isNaN(dueDate.getTime()) || dueDate < today) return null;

  const months = Math.max(1, (dueDate.getFullYear() - now.getFullYear()) * 12 + dueDate.getMonth() - now.getMonth());
  return Math.ceil(Math.max(cost - savedAmount, 0) / months);
}

export function isInMonth(date: string, offset = 0, now = new Date()) {
  const parsed = new Date(`${date}T00:00:00`);
  const target = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return parsed.getFullYear() === target.getFullYear() && parsed.getMonth() === target.getMonth();
}

export function localDateInputValue(date = new Date()) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}
