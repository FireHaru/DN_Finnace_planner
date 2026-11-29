"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { DataIssue } from "@/components/DataIssue";
import { MoneyInput } from "@/components/MoneyInput";
import { PageHeader } from "@/components/PageHeader";
import { useFinance } from "@/components/FinanceProvider";
import {
  deleteBudgetAction,
  deleteRecurringTransactionAction,
  getBudgetSettingsAction,
  saveBudgetAction,
  saveRecurringTransactionAction,
} from "@/lib/finance-actions";
import {
  CATEGORY_LABEL,
  EXPENSE_CATEGORIES,
  budgetAlertLevel,
  budgetUsagePercent,
  formatVND,
  isInMonth,
  localDateInputValue,
  moneyInputValue,
  type BudgetItem,
  type Category,
  type RecurringTransactionItem,
  type TxType,
} from "@/lib/finance";

export function BudgetSettingsPage() {
  const { transactions, refresh } = useFinance();
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [recurring, setRecurring] = useState<RecurringTransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [budgetCategory, setBudgetCategory] = useState<(typeof EXPENSE_CATEGORIES)[number]>(EXPENSE_CATEGORIES[0]);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [type, setType] = useState<TxType>("EXPENSE");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<Category>("BILLS");
  const [dayOfMonth, setDayOfMonth] = useState(String(new Date().getDate()));
  const [startDate, setStartDate] = useState(localDateInputValue());

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const settings = await getBudgetSettingsAction();
      setBudgets(settings.budgets);
      setRecurring(settings.recurringTransactions);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải ngân sách.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    getBudgetSettingsAction()
      .then((settings) => {
        if (!active) return;
        setBudgets(settings.budgets);
        setRecurring(settings.recurringTransactions);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Không thể tải ngân sách.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const currentMonthExpenses = useMemo(
    () => transactions.filter((transaction) => transaction.type === "EXPENSE" && isInMonth(transaction.date)),
    [transactions],
  );
  async function saveBudget(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await saveBudgetAction({ category: budgetCategory, monthlyLimit: moneyInputValue(budgetAmount) });
      if (!result.success) throw new Error(result.message);
      toast.success("Đã lưu ngân sách tháng");
      setBudgetAmount("");
      await loadSettings();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Không thể lưu ngân sách.");
    } finally {
      setSaving(false);
    }
  }

  async function removeBudget(id: string) {
    try {
      const result = await deleteBudgetAction(id);
      if (!result.success) throw new Error(result.message);
      setBudgets((items) => items.filter((item) => item.id !== id));
      toast.success("Đã xoá ngân sách");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Không thể xoá ngân sách.");
    }
  }

  async function saveRecurring(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await saveRecurringTransactionAction({
        type,
        amount: moneyInputValue(amount),
        description,
        category,
        dayOfMonth,
        startDate,
      });
      if (!result.success) throw new Error(result.message);
      toast.success(result.data.generated ? `Đã tạo lịch và sinh ${result.data.generated} giao dịch` : "Đã lưu lịch giao dịch định kỳ");
      for (const milestone of result.data.milestones) {
        toast.success(`Bạn đã tiết kiệm được ${milestone.milestone}% cho "${milestone.name}"!`);
      }
      setAmount("");
      setDescription("");
      await Promise.all([loadSettings(), refresh()]);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Không thể lưu giao dịch định kỳ.");
    } finally {
      setSaving(false);
    }
  }

  async function removeRecurring(id: string) {
    try {
      const result = await deleteRecurringTransactionAction(id);
      if (!result.success) throw new Error(result.message);
      setRecurring((items) => items.filter((item) => item.id !== id));
      toast.success("Đã xoá lịch. Các giao dịch đã sinh vẫn được giữ lại.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Không thể xoá lịch.");
    }
  }

  return (
    <>
      <PageHeader eyebrow="KẾ HOẠCH THÁNG" title="Ngân sách & định kỳ" subtitle="Đặt giới hạn chi tiêu và tự ghi nhận các khoản lặp lại mỗi tháng." />
      {error && <DataIssue message={error} onRetry={() => void loadSettings()} />}
      <div className="planning-grid">
        <section className="panel planning-panel">
          <div className="panel-heading"><div><h2>Ngân sách theo danh mục</h2><p>Cảnh báo khi dùng 80% ngân sách và khi chạm hoặc vượt 100%.</p></div></div>
          <form className="planning-form" onSubmit={(event) => void saveBudget(event)}>
            <label className="form-field"><span>Danh mục</span><select value={budgetCategory} onChange={(event) => setBudgetCategory(event.target.value as (typeof EXPENSE_CATEGORIES)[number])}>{EXPENSE_CATEGORIES.map((item) => <option value={item} key={item}>{CATEGORY_LABEL[item]}</option>)}</select></label>
            <label className="form-field"><span>Giới hạn mỗi tháng <i>(VND)</i></span><MoneyInput placeholder="Ví dụ: 3000000" value={budgetAmount} onValueChange={setBudgetAmount} /></label>
            <button className="button button-primary" disabled={saving} type="submit">Lưu / cập nhật ngân sách</button>
          </form>
          {loading ? <div className="empty-table">Đang tải…</div> : budgets.length === 0 ? <div className="empty-table">Chưa có ngân sách. Tạo giới hạn đầu tiên ở trên.</div> : (
            <div className="budget-list">{budgets.map((budget) => {
              const spent = currentMonthExpenses.filter((item) => item.category === budget.category).reduce((total, item) => total + item.amount, 0);
              const percent = budgetUsagePercent(spent, budget.monthlyLimit);
              const level = budgetAlertLevel(spent, budget.monthlyLimit);
              const exceeded = level === "exceeded";
              const warning = level === "warning";
              return (
                <article className={`budget-row${exceeded ? " budget-row-over" : warning ? " budget-row-warning" : ""}`} key={budget.id}>
                  <div className="budget-row-heading"><div><strong>{CATEGORY_LABEL[budget.category]}</strong><span>{formatVND(spent)} / {formatVND(budget.monthlyLimit)}</span></div><button className="text-button" type="button" onClick={() => void removeBudget(budget.id)}>Xoá</button></div>
                  <div className="budget-track"><span style={{ width: `${Math.min(percent, 100)}%` }} /></div>
                  <p className="budget-status">{exceeded ? `Vượt ngân sách ${formatVND(spent - budget.monthlyLimit)} (${Math.round(percent)}%).` : warning ? `Đã dùng ${Math.round(percent)}% ngân sách. Sắp chạm giới hạn.` : `Đã dùng ${Math.round(percent)}% ngân sách tháng này.`}</p>
                </article>
              );
            })}</div>
          )}
        </section>

        <section className="panel planning-panel">
          <div className="panel-heading"><div><h2>Giao dịch định kỳ</h2><p>Lương, tiền trọ và khoản thu chi lặp lại hàng tháng.</p></div></div>
          <form className="planning-form" onSubmit={(event) => void saveRecurring(event)}>
            <label className="form-field"><span>Loại</span><select value={type} onChange={(event) => { const next = event.target.value as TxType; setType(next); if (next === "EXPENSE" && category === "SALARY") setCategory("FOOD"); }}><option value="EXPENSE">Chi tiêu</option><option value="INCOME">Thu nhập</option></select></label>
            <label className="form-field"><span>Số tiền <i>(VND)</i></span><MoneyInput placeholder="Ví dụ: 8000000" value={amount} onValueChange={setAmount} /></label>
            <label className="form-field"><span>Mô tả</span><input maxLength={120} placeholder="Ví dụ: Tiền trọ" value={description} onChange={(event) => setDescription(event.target.value)} required /></label>
            <div className="form-field-row"><label className="form-field"><span>Danh mục</span><select value={category} onChange={(event) => setCategory(event.target.value as Category)}>{(type === "INCOME" ? ["SALARY", ...EXPENSE_CATEGORIES] : EXPENSE_CATEGORIES).map((item) => <option value={item} key={item}>{CATEGORY_LABEL[item as Category]}</option>)}</select></label><label className="form-field"><span>Ngày hàng tháng</span><select value={dayOfMonth} onChange={(event) => setDayOfMonth(event.target.value)}>{Array.from({ length: 31 }, (_, index) => String(index + 1)).map((day) => <option value={day} key={day}>{day}</option>)}</select></label></div>
            <label className="form-field"><span>Bắt đầu từ ngày</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required /></label>
            <button className="button button-primary" disabled={saving} type="submit">Tạo lịch định kỳ</button>
          </form>
          <div className="recurring-list-heading"><strong>Lịch đã tạo</strong><span>Tự sinh khi bạn mở ứng dụng trong tháng đó.</span></div>
          {recurring.length === 0 ? <div className="empty-table">Chưa có lịch định kỳ.</div> : <div className="recurring-list">{recurring.map((item) => <article className="recurring-row" key={item.id}><div><strong>{item.description}</strong><span>{item.type === "INCOME" ? "Thu nhập" : "Chi tiêu"} · {CATEGORY_LABEL[item.category]} · Ngày {item.dayOfMonth} hàng tháng</span></div><strong className={item.type === "INCOME" ? "amount-income" : "amount-expense"}>{item.type === "INCOME" ? "+" : "−"}{formatVND(item.amount)}</strong><button className="text-button" type="button" onClick={() => void removeRecurring(item.id)}>Xoá lịch</button></article>)}</div>}
        </section>
      </div>
    </>
  );
}
