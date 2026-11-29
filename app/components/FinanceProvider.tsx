"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { MilestoneNotice, Transaction, WishlistItem } from "@/lib/finance";
import {
  contributeToWishlistAction,
  deleteTransactionAction,
  deleteWishlistAction,
  saveTransactionAction,
  saveWishlistAction,
  syncRecurringTransactionsAction,
} from "@/lib/finance-actions";
import type { FinanceActionResult } from "@/lib/finance-actions";

interface FinanceContextValue {
  transactions: Transaction[];
  wishlist: WishlistItem[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  saveTransaction: (input: Omit<Transaction, "id">, id?: string) => Promise<MilestoneNotice[]>;
  deleteTransaction: (id: string) => Promise<MilestoneNotice[]>;
  saveWish: (input: Omit<WishlistItem, "id" | "notified" | "savedAmount">, id?: string) => Promise<void>;
  contributeToWish: (id: string, amount: number) => Promise<void>;
  deleteWish: (id: string) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

async function request<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || "Yêu cầu không thành công. Vui lòng thử lại.");
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function unwrapAction<T>(result: FinanceActionResult<T>): T {
  if (!result.success) throw new Error(result.message);
  return result.data;
}

function announceMilestones(milestones: MilestoneNotice[]) {
  for (const { name, milestone } of milestones) {
    toast.success(`Bạn đã tiết kiệm được ${milestone}% cho "${name}"!`);
  }
}

async function loadFinance() {
  const syncResult = unwrapAction(await syncRecurringTransactionsAction());
  const [transactions, wishlist] = await Promise.all([
    request<Transaction[]>("/api/transactions"),
    request<WishlistItem[]>("/api/wishlist"),
  ]);
  return { transactions, wishlist, milestones: syncResult.milestones };
}

function errorMessage(cause: unknown) {
  return cause instanceof Error ? cause.message : "Không thể tải dữ liệu.";
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await loadFinance();
      setTransactions(data.transactions);
      setWishlist(data.wishlist);
      setError(null);
      announceMilestones(data.milestones);
    } catch (cause) {
      setError(errorMessage(cause));
      throw cause;
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadFinance()
      .then((data) => {
        if (!active) return;
        setTransactions(data.transactions);
        setWishlist(data.wishlist);
        setError(null);
        announceMilestones(data.milestones);
      })
      .catch((cause: unknown) => {
        if (active) setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const saveTransaction = useCallback(async (input: Omit<Transaction, "id">, id?: string) => {
    const result = unwrapAction(await saveTransactionAction(input, id));
    await refresh();
    announceMilestones(result.milestones);
    return result.milestones;
  }, [refresh]);

  const deleteTransaction = useCallback(async (id: string) => {
    const result = unwrapAction(await deleteTransactionAction(id));
    await refresh();
    announceMilestones(result.milestones);
    return result.milestones;
  }, [refresh]);

  const saveWish = useCallback(async (input: Omit<WishlistItem, "id" | "notified" | "savedAmount">, id?: string) => {
    unwrapAction(await saveWishlistAction(input, id));
    await refresh();
  }, [refresh]);

  const contributeToWish = useCallback(async (id: string, amount: number) => {
    const milestones = unwrapAction(await contributeToWishlistAction(id, amount));
    await refresh();
    announceMilestones(milestones);
  }, [refresh]);

  const deleteWish = useCallback(async (id: string) => {
    unwrapAction(await deleteWishlistAction(id));
    await refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ transactions, wishlist, loading, error, refresh, saveTransaction, deleteTransaction, saveWish, contributeToWish, deleteWish }),
    [transactions, wishlist, loading, error, refresh, saveTransaction, deleteTransaction, saveWish, contributeToWish, deleteWish],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) throw new Error("useFinance must be used within FinanceProvider.");
  return context;
}
