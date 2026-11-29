import "server-only";
import { getAuthSession } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  newlyReachedMilestones,
  monthlyOccurrenceDate,
  type BudgetItem,
  type ExpenseCategory,
  type MilestoneNotice,
  type Priority,
  type SavingsMilestone,
  type Transaction,
  type RecurringTransactionItem,
  type TxType,
  type WishCategory,
} from "@/lib/finance";

export class UnauthenticatedError extends Error {
  constructor() {
    super("Bạn cần đăng nhập để truy cập dữ liệu này.");
    this.name = "UnauthenticatedError";
  }
}

export async function requireUser() {
  const session = await getAuthSession();
  if (!session?.user?.id) throw new UnauthenticatedError();
  return session.user;
}

export interface TransactionFilters {
  period?: "this" | "last" | "all";
  type?: TxType | "all";
  category?: string | "all";
  query?: string;
}

export interface WishlistDTO {
  id: string;
  name: string;
  cost: number;
  savedAmount: number;
  priority: Priority;
  category: WishCategory;
  notified: number[];
  deadline: string | null;
}

function monthRange(period: TransactionFilters["period"]) {
  if (!period || period === "all") return undefined;
  const now = new Date();
  const monthOffset = period === "last" ? -1 : 0;
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthOffset + 1, 1));
  return { gte: start, lt: end };
}

function transactionDTO(row: {
  id: string;
  type: string;
  amount: { toString(): string };
  description: string;
  category: string;
  date: Date;
}): Transaction {
  return {
    id: row.id,
    type: row.type as TxType,
    amount: Number(row.amount),
    description: row.description,
    category: row.category as Transaction["category"],
    date: row.date.toISOString().slice(0, 10),
  };
}

function wishlistDTO(row: {
  id: string;
  name: string;
  cost: { toString(): string };
  savedAmount: { toString(): string };
  priority: string;
  category: string;
  notified: number[];
  deadline: Date | null;
}): WishlistDTO {
  return {
    id: row.id,
    name: row.name,
    cost: Number(row.cost),
    savedAmount: Number(row.savedAmount),
    priority: row.priority as Priority,
    category: row.category as WishCategory,
    notified: row.notified,
    deadline: row.deadline?.toISOString().slice(0, 10) ?? null,
  };
}

export async function getTransactions(filters: TransactionFilters = {}) {
  const user = await requireUser();
  return listTransactionsForUser(user.id, filters);
}

export async function listTransactionsForUser(userId: string, filters: TransactionFilters = {}) {
  const date = monthRange(filters.period);
  const rows = await prisma.transaction.findMany({
    where: {
      userId,
      ...(date ? { date } : {}),
      ...(filters.type && filters.type !== "all" ? { type: filters.type } : {}),
      ...(filters.category && filters.category !== "all" ? { category: filters.category } : {}),
      ...(filters.query?.trim()
        ? { description: { contains: filters.query.trim(), mode: "insensitive" as const } }
        : {}),
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(transactionDTO);
}

export async function listBudgetsForUser(userId: string): Promise<BudgetItem[]> {
  const rows = await prisma.budget.findMany({ where: { userId }, orderBy: { category: "asc" } });
  return rows.map((row) => ({
    id: row.id,
    category: row.category as ExpenseCategory,
    monthlyLimit: Number(row.monthlyLimit),
  }));
}

export async function saveBudget(userId: string, input: { category: ExpenseCategory; monthlyLimit: number }, id?: string) {
  if (id) {
    const updated = await prisma.budget.updateMany({
      where: { id, userId },
      data: { category: input.category, monthlyLimit: input.monthlyLimit, updatedAt: new Date() },
    });
    if (!updated.count) throw new Error("Không tìm thấy ngân sách.");
    return;
  }
  await prisma.budget.upsert({
    where: { userId_category: { userId, category: input.category } },
    create: { userId, ...input },
    update: { monthlyLimit: input.monthlyLimit, updatedAt: new Date() },
  });
}

export async function deleteBudget(userId: string, id: string) {
  const deleted = await prisma.budget.deleteMany({ where: { id, userId } });
  if (!deleted.count) throw new Error("Không tìm thấy ngân sách.");
}

export async function listRecurringTransactionsForUser(userId: string): Promise<RecurringTransactionItem[]> {
  const rows = await prisma.recurringTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  return rows.map((row) => ({
    id: row.id,
    type: row.type as TxType,
    amount: Number(row.amount),
    description: row.description,
    category: row.category as Transaction["category"],
    dayOfMonth: row.dayOfMonth,
    startDate: row.startDate.toISOString().slice(0, 10),
    active: row.active,
  }));
}

export async function saveRecurringTransaction(
  userId: string,
  input: Omit<RecurringTransactionItem, "id" | "active">,
) {
  await prisma.recurringTransaction.create({
    data: {
      userId,
      type: input.type,
      amount: input.amount,
      description: input.description,
      category: input.category,
      dayOfMonth: input.dayOfMonth,
      startDate: new Date(`${input.startDate}T00:00:00.000Z`),
    },
  });
}

export async function deleteRecurringTransaction(userId: string, id: string) {
  const deleted = await prisma.recurringTransaction.deleteMany({ where: { id, userId } });
  if (!deleted.count) throw new Error("Không tìm thấy giao dịch định kỳ.");
}

function monthStart(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function shiftMonth(date: Date, offset: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
}

export async function generateDueRecurringTransactions(userId: string, now = new Date()) {
  const schedules = await prisma.recurringTransaction.findMany({ where: { userId, active: true } });
  const localParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const calendar = Object.fromEntries(localParts.map((part) => [part.type, part.value]));
  const thisMonth = new Date(Date.UTC(Number(calendar.year), Number(calendar.month) - 1, 1));
  const today = new Date(Date.UTC(Number(calendar.year), Number(calendar.month) - 1, Number(calendar.day)));
  let generated = 0;
  const milestones: MilestoneNotice[] = [];

  for (const schedule of schedules) {
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM recurring_transactions WHERE id = ${schedule.id} FOR UPDATE`;
      const current = await tx.recurringTransaction.findFirst({ where: { id: schedule.id, userId, active: true } });
      if (!current) return { generated: 0, milestones: [] as MilestoneNotice[] };

      const start = monthStart(current.startDate);
      const startDate = new Date(`${current.startDate.toISOString().slice(0, 10)}T00:00:00.000Z`);
      let month = current.lastGeneratedMonth ? shiftMonth(current.lastGeneratedMonth, 1) : start;
      const due: { month: Date; date: Date }[] = [];

      while (month <= thisMonth) {
        if (month < start) {
          month = start;
          continue;
        }
        const date = monthlyOccurrenceDate(month, current.dayOfMonth, startDate);
        if (date > today) break;
        due.push({ month, date });
        month = shiftMonth(month, 1);
      }
      if (!due.length) return { generated: 0, milestones: [] as MilestoneNotice[] };

      await lockFinanceRows(tx);
      for (const occurrence of due) {
        await tx.transaction.create({
          data: {
            userId,
            type: current.type,
            amount: current.amount,
            description: current.description,
            category: current.category,
            date: occurrence.date,
            recurringId: current.id,
            recurringMonth: occurrence.month,
          },
        });
      }

      const lastProcessed = due[due.length - 1]!.month;
      await tx.recurringTransaction.update({
        where: { id: current.id },
        data: { lastGeneratedMonth: lastProcessed, updatedAt: now },
      });
      return { generated: due.length, milestones: [] as MilestoneNotice[] };
    });
    generated += result.generated;
    milestones.push(...result.milestones);
  }
  return { generated, milestones };
}

export async function getWishlist() {
  const user = await requireUser();
  return listWishlistForUser(user.id);
}

export async function listWishlistForUser(userId: string) {
  const rows = await prisma.wishlist.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(wishlistDTO);
}

async function lockFinanceRows(tx: Prisma.TransactionClient) {
  await tx.$queryRaw`SELECT id FROM finance_fund_lock WHERE id = 1 FOR UPDATE`;
}

async function currentBalance(tx: Prisma.TransactionClient, userId: string) {
  const rows = await tx.transaction.findMany({
    where: { userId },
    select: { type: true, amount: true },
  });
  return rows.reduce(
    (total, row) => total + (row.type === "INCOME" ? Number(row.amount) : -Number(row.amount)),
    0,
  );
}

async function saveNewMilestones(
  tx: Prisma.TransactionClient,
  goal: { id: string; name: string; cost: { toString(): string }; savedAmount: { toString(): string }; notified: number[] },
  contribution: number,
): Promise<MilestoneNotice[]> {
  const levels = newlyReachedMilestones(
    Number(goal.savedAmount),
    Number(goal.savedAmount) + contribution,
    Number(goal.cost),
    goal.notified,
  );
  if (levels.length) {
    await tx.wishlist.update({
      where: { id: goal.id },
      data: { notified: [...goal.notified, ...levels] },
    });
  }
  return levels.map((milestone) => ({ name: goal.name, milestone }));
}

export async function saveTransaction(
  userId: string,
  input: { type: TxType; amount: number; description: string; category: string; date: string },
  id?: string,
) {
  return prisma.$transaction(async (tx) => {
    await lockFinanceRows(tx);
    if (id) {
      const current = await tx.transaction.findFirst({ where: { id, userId }, select: { id: true } });
      if (!current) throw new Error("Không tìm thấy giao dịch.");
      await tx.transaction.update({
        where: { id },
        data: {
          type: input.type,
          amount: input.amount,
          description: input.description,
          category: input.category,
          date: new Date(`${input.date}T00:00:00.000Z`),
          updatedAt: new Date(),
        },
      });
    } else {
      await tx.transaction.create({
        data: {
          userId,
          type: input.type,
          amount: input.amount,
          description: input.description,
          category: input.category,
          date: new Date(`${input.date}T00:00:00.000Z`),
        },
      });
    }
    return [] as MilestoneNotice[];
  });
}
export async function deleteTransaction(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    await lockFinanceRows(tx);
    const deleted = await tx.transaction.deleteMany({ where: { id, userId } });
    if (!deleted.count) throw new Error("Không tìm thấy giao dịch.");
    return [] as MilestoneNotice[];
  });
}

export async function saveWishlist(
  userId: string,
  input: { name: string; cost: number; priority: Priority; category: WishCategory; deadline: string },
  id?: string,
) {
  if (id) {
    const current = await prisma.wishlist.findFirst({
      where: { id, userId },
      select: { savedAmount: true },
    });
    if (!current) throw new Error("Không tìm thấy mục tiêu.");
    if (Number(current.savedAmount) > input.cost) {
      throw new Error("Chi phí mục tiêu không thể thấp hơn số tiền đã bỏ vào quỹ.");
    }
    await prisma.wishlist.update({
      where: { id },
      data: {
        name: input.name,
        cost: input.cost,
        priority: input.priority,
        category: input.category,
        deadline: new Date(`${input.deadline}T00:00:00.000Z`),
        updatedAt: new Date(),
      },
    });
    return;
  }

  await prisma.wishlist.create({
    data: {
      userId,
      name: input.name,
      cost: input.cost,
      priority: input.priority,
      category: input.category,
      deadline: new Date(`${input.deadline}T00:00:00.000Z`),
    },
  });
}

export async function deleteWishlist(userId: string, id: string) {
  const deleted = await prisma.wishlist.deleteMany({ where: { id, userId } });
  if (!deleted.count) throw new Error("Không tìm thấy mục tiêu.");
}

export async function contributeToWishlist(userId: string, id: string, amount: number) {
  return prisma.$transaction(async (tx) => {
    await lockFinanceRows(tx);
    const goal = await tx.wishlist.findFirst({
      where: { id, userId },
      select: { id: true, name: true, cost: true, savedAmount: true, notified: true },
    });
    if (!goal) throw new Error("Không tìm thấy mục tiêu.");

    const [balance, goals] = await Promise.all([
      currentBalance(tx, userId),
      tx.wishlist.findMany({ where: { userId }, select: { savedAmount: true } }),
    ]);
    const availableBalance = balance - goals.reduce((sum, item) => sum + Number(item.savedAmount), 0);
    if (amount > Number(goal.cost) - Number(goal.savedAmount)) {
      throw new Error("Số tiền vượt quá phần còn thiếu của mục tiêu.");
    }
    if (amount > availableBalance) throw new Error("Số dư khả dụng không đủ để chuyển vào quỹ.");

    await tx.wishlist.update({
      where: { id },
      data: { savedAmount: { increment: amount }, updatedAt: new Date() },
    });
    return saveNewMilestones(tx, goal, amount);
  });
}
