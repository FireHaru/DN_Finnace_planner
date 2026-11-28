"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, CirclePlus, LoaderCircle, Pencil, Search, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { DataIssue } from "@/components/DataIssue";
import { LoadingState } from "@/components/LoadingState";
import { PageHeader } from "@/components/PageHeader";
import { TransactionDialog } from "@/components/TransactionDialog";
import { useFinance } from "@/components/FinanceProvider";
import { CATEGORY_LABEL, CATEGORIES, formatVND, type Transaction } from "@/lib/finance";

export function TransactionsPage({ initialAdd = false }: { initialAdd?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { transactions, loading, error, refresh, deleteTransaction } = useFinance();
  const initialPeriod = searchParams.get("period");
  const initialType = searchParams.get("type");
  const initialCategory = searchParams.get("category");
  const [period, setPeriod] = useState<"this" | "last" | "all">(initialPeriod === "last" || initialPeriod === "all" ? initialPeriod : "this");
  const [type, setType] = useState<"all" | "INCOME" | "EXPENSE">(initialType === "INCOME" || initialType === "EXPENSE" ? initialType : "all");
  const [category, setCategory] = useState<"all" | Transaction["category"]>(
    CATEGORIES.includes(initialCategory as Transaction["category"]) ? (initialCategory as Transaction["category"]) : "all",
  );
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [serverFiltered, setServerFiltered] = useState<Transaction[]>([]);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [filterLoading, setFilterLoading] = useState(true);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [adding, setAdding] = useState(initialAdd);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const queryString = useMemo(
    () => new URLSearchParams({ period, type, category, q: query }).toString(),
    [period, type, category, query],
  );

  useEffect(() => {
    router.replace(`/giao-dich?${queryString}`, { scroll: false });
  }, [queryString, router]);

  useEffect(() => {
    let active = true;
    fetch(`/api/transactions?${queryString}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) {
          const body = await response.json() as { error?: string };
          throw new Error(body.error ?? "Không thể lọc giao dịch.");
        }
        return response.json() as Promise<Transaction[]>;
      })
      .then((rows) => {
        if (!active) return;
        setServerFiltered(rows);
        setFilterError(null);
      })
      .catch((cause: unknown) => {
        if (active) setFilterError(cause instanceof Error ? cause.message : "Không thể lọc giao dịch.");
      })
      .finally(() => {
        if (active) setFilterLoading(false);
      });

    return () => {
      active = false;
    };
  }, [queryString, transactions]);

  const filtered = serverFiltered;

  const totals = filtered.reduce((sum, transaction) => ({
    income: sum.income + (transaction.type === "INCOME" ? transaction.amount : 0),
    expense: sum.expense + (transaction.type === "EXPENSE" ? transaction.amount : 0),
  }), { income: 0, expense: 0 });

  async function confirmRemove() {
    if (!deleteTarget || deletingId) return;
    const transaction = deleteTarget;
    setDeletingId(transaction.id);
    try {
      await deleteTransaction(transaction.id);
      toast.success("Đã xoá giao dịch");
      setDeleteTarget(null);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Không thể xoá giao dịch.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="SỔ THU CHI"
        title="Giao dịch"
        subtitle="Theo dõi từng khoản thu, chi để hiểu rõ dòng tiền của bạn."
        action={<button className="button button-primary" onClick={() => setAdding(true)} type="button"><CirclePlus size={17} /> Thêm giao dịch</button>}
      />
      {(error || filterError) && <DataIssue message={error ?? filterError ?? ""} onRetry={() => void refresh().catch(() => undefined)} />}
      <section className="transaction-overview">
        <div><span>Đang hiển thị</span><strong>{filtered.length} <small>giao dịch</small></strong></div>
        <div><span>Tổng thu trong danh sách</span><strong className="amount-income">{formatVND(totals.income)}</strong></div>
        <div><span>Tổng chi trong danh sách</span><strong className="amount-expense">{formatVND(totals.expense)}</strong></div>
      </section>
      <section className="panel transaction-panel">
        <div className="filter-toolbar">
          <label className="search-field"><Search size={16} /><input aria-label="Tìm mô tả giao dịch" placeholder="Tìm giao dịch..." value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <select aria-label="Lọc theo thời gian" value={period} onChange={(event) => setPeriod(event.target.value as "this" | "last" | "all")}>
            <option value="this">Tháng này</option><option value="last">Tháng trước</option><option value="all">Tất cả thời gian</option>
          </select>
          <select aria-label="Lọc theo loại" value={type} onChange={(event) => setType(event.target.value as "all" | "INCOME" | "EXPENSE")}>
            <option value="all">Thu & chi</option><option value="INCOME">Thu nhập</option><option value="EXPENSE">Chi tiêu</option>
          </select>
          <select aria-label="Lọc theo danh mục" value={category} onChange={(event) => setCategory(event.target.value as "all" | Transaction["category"])}>
            <option value="all">Mọi danh mục</option>{CATEGORIES.map((item) => <option value={item} key={item}>{CATEGORY_LABEL[item]}</option>)}
          </select>
        </div>
        {((loading && transactions.length === 0) || (filterLoading && filtered.length === 0)) ? <LoadingState /> : filtered.length === 0 ? (
          <div className="empty-table">{transactions.length === 0 ? "Sổ giao dịch đang trống. Thêm khoản thu hoặc chi đầu tiên để bắt đầu." : "Không có giao dịch nào khớp với bộ lọc."}</div>
        ) : (
          <>
            <div className="transaction-table-wrap">
              <table className="transaction-table">
                <thead><tr><th>Giao dịch</th><th>Danh mục</th><th>Ngày</th><th className="align-right">Số tiền</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
                <tbody>{filtered.map((transaction) => (
                  <tr key={transaction.id}>
                    <td><div className="transaction-name"><span className={`transaction-symbol ${transaction.type === "INCOME" ? "transaction-symbol-income" : "transaction-symbol-expense"}`}>{transaction.type === "INCOME" ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><div><strong>{transaction.description}</strong><span>{transaction.type === "INCOME" ? "Thu nhập" : "Chi tiêu"}</span></div></div></td>
                    <td><span className="category-pill">{CATEGORY_LABEL[transaction.category]}</span></td>
                    <td className="date-cell">{new Date(`${transaction.date}T00:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "short", year: "numeric" })}</td>
                    <td className={`align-right transaction-amount ${transaction.type === "INCOME" ? "amount-income" : "amount-expense"}`}>{transaction.type === "INCOME" ? "+" : "−"}{formatVND(transaction.amount)}</td>
                    <td><div className="row-actions"><button type="button" className="icon-button" aria-label={`Sửa ${transaction.description}`} onClick={() => setEditing(transaction)}><Pencil size={15} /></button><button type="button" className="icon-button delete-action" aria-label={`Xoá ${transaction.description}`} disabled={deletingId === transaction.id} onClick={() => setDeleteTarget(transaction)}><Trash2 size={15} /></button></div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <div className="transaction-cards">{filtered.map((transaction) => (
              <article className="transaction-card" key={transaction.id}>
                <span className={`transaction-symbol ${transaction.type === "INCOME" ? "transaction-symbol-income" : "transaction-symbol-expense"}`}>{transaction.type === "INCOME" ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}</span>
                <div className="transaction-card-main"><strong>{transaction.description}</strong><span>{CATEGORY_LABEL[transaction.category]} · {new Date(`${transaction.date}T00:00:00`).toLocaleDateString("vi-VN")}</span></div>
                <div className="transaction-card-side"><strong className={transaction.type === "INCOME" ? "amount-income" : "amount-expense"}>{transaction.type === "INCOME" ? "+" : "−"}{formatVND(transaction.amount)}</strong><span className="row-actions"><button type="button" className="icon-button" aria-label={`Sửa ${transaction.description}`} onClick={() => setEditing(transaction)}><Pencil size={14} /></button><button type="button" className="icon-button delete-action" aria-label={`Xoá ${transaction.description}`} disabled={deletingId === transaction.id} onClick={() => setDeleteTarget(transaction)}><Trash2 size={14} /></button></span></div>
              </article>
            ))}</div>
          </>
        )}
      </section>
      {(adding || editing) && <TransactionDialog transaction={editing} onClose={() => { setAdding(false); setEditing(null); }} />}
      {deleteTarget && (
        <div
          className="modal-backdrop delete-confirm-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingId) setDeleteTarget(null);
          }}
          role="presentation"
        >
          <section
            aria-describedby="delete-confirm-description"
            aria-labelledby="delete-confirm-title"
            aria-modal="true"
            className="modal-card delete-confirm-card"
            onKeyDown={(event) => {
              if (event.key === "Escape" && !deletingId) setDeleteTarget(null);
            }}
            role="alertdialog"
          >
            <div className="delete-confirm-icon"><TriangleAlert size={21} /></div>
            <h2 id="delete-confirm-title">Xoá giao dịch này?</h2>
            <p className="delete-confirm-copy" id="delete-confirm-description">
              Giao dịch sẽ bị xoá vĩnh viễn và không thể khôi phục.
            </p>
            <div className="delete-confirm-item">
              <span className={`transaction-symbol ${deleteTarget.type === "INCOME" ? "transaction-symbol-income" : "transaction-symbol-expense"}`}>
                {deleteTarget.type === "INCOME" ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
              </span>
              <div className="delete-confirm-details">
                <strong>{deleteTarget.description}</strong>
                <span>
                  {deleteTarget.type === "INCOME" ? "Thu nhập" : "Chi tiêu"}
                  {" · "}
                  {new Date(`${deleteTarget.date}T00:00:00`).toLocaleDateString("vi-VN", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
              </div>
              <strong className={`delete-confirm-amount ${deleteTarget.type === "INCOME" ? "amount-income" : "amount-expense"}`}>
                {deleteTarget.type === "INCOME" ? "+" : "−"}{formatVND(deleteTarget.amount)}
              </strong>
            </div>
            <div className="delete-confirm-actions">
              <button
                autoFocus
                className="button button-outline"
                disabled={Boolean(deletingId)}
                onClick={() => setDeleteTarget(null)}
                type="button"
              >
                Huỷ
              </button>
              <button
                className="button delete-confirm-submit"
                disabled={Boolean(deletingId)}
                onClick={() => void confirmRemove()}
                type="button"
              >
                {deletingId
                  ? <><LoaderCircle className="auth-spinner" size={15} /> Đang xoá...</>
                  : <><Trash2 size={15} /> Xoá giao dịch</>}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
