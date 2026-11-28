import "server-only";
import { getAuthSession } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  newlyReachedMilestones,
  type MilestoneNotice,
  type Priority,
  type SavingsMilestone,
  type Transaction,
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
  userId: string,
  previousBalance: number,
  balance: number,
): Promise<MilestoneNotice[]> {
  if (balance <= previousBalance) return [];

  const goals = await tx.wishlist.findMany({
    where: { userId },
    select: { id: true, name: true, cost: true, notified: true },
  });
  const notices: MilestoneNotice[] = [];

  for (const goal of goals) {
    const levels = newlyReachedMilestones(previousBalance, balance, Number(goal.cost), goal.notified);
    for (const milestone of levels) {
      await tx.wishlist.update({
        where: { id: goal.id },
        data: { notified: { push: milestone } },
      });
      notices.push({ name: goal.name, milestone });
    }
  }

  return notices;
}

export async function saveTransaction(
  userId: string,
  input: { type: TxType; amount: number; description: string; category: string; date: string },
  id?: string,
) {
  return prisma.$transaction(async (tx) => {
    await lockFinanceRows(tx);
    const previousBalance = await currentBalance(tx, userId);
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
    const balance = await currentBalance(tx, userId);
    return saveNewMilestones(tx, userId, previousBalance, balance);
  });
}
export async function deleteTransaction(userId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    await lockFinanceRows(tx);
    const previousBalance = await currentBalance(tx, userId);
    const deleted = await tx.transaction.deleteMany({ where: { id, userId } });
    if (!deleted.count) throw new Error("Không tìm thấy giao dịch.");
    const balance = await currentBalance(tx, userId);
    return saveNewMilestones(tx, userId, previousBalance, balance);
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
      select: { cost: true, savedAmount: true },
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
  });
}
