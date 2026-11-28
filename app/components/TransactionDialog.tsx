"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, X } from "lucide-react";
import { toast } from "sonner";
import { useFinance } from "@/components/FinanceProvider";
import { MoneyInput } from "@/components/MoneyInput";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { CATEGORY_LABEL, CATEGORIES, formatMoneyInput, localDateInputValue, moneyInputValue, transactionSchema, type Category, type Transaction, type TxType } from "@/lib/finance";

export function TransactionDialog({ transaction, onClose }: { transaction: Transaction | null; onClose: () => void }) {
  const { saveTransaction } = useFinance();
  const [type, setType] = useState<TxType>(transaction?.type ?? "EXPENSE");
  const [amount, setAmount] = useState(transaction ? formatMoneyInput(String(transaction.amount)) : "");
  const [description, setDescription] = useState(transaction?.description ?? "");
  const [category, setCategory] = useState<Category>(transaction?.category ?? "FOOD");
  const [date, setDate] = useState(transaction?.date ?? localDateInputValue());
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = transactionSchema.safeParse({ type, amount: moneyInputValue(amount), description, category, date });
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const field = String(issue.path[0] ?? "form");
        nextErrors[field] ??= issue.message;
      }
      setFieldErrors(nextErrors);
      setFormError("");
      return;
    }
    setSaving(true);
    setFieldErrors({});
    setFormError("");
    try {
      await saveTransaction(result.data, transaction?.id);
      toast.success(transaction ? "Đã cập nhật giao dịch" : "Đã thêm giao dịch");
      onClose();
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : "Không thể lưu giao dịch.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="modal-card" aria-labelledby="transaction-dialog-title">
        <div className="modal-heading"><div><p className="eyebrow">SỔ THU CHI</p><DialogTitle id="transaction-dialog-title">{transaction ? "Chỉnh sửa giao dịch" : "Thêm giao dịch"}</DialogTitle></div><button className="icon-button" type="button" aria-label="Đóng" disabled={saving} onClick={onClose}><X size={19} /></button></div>
        <form className="modal-form" onSubmit={(event) => void submit(event)} noValidate>
          <div className="segmented-control"><button className={type === "EXPENSE" ? "selected" : ""} type="button" onClick={() => setType("EXPENSE")}><ArrowUpRight size={15} /> Chi tiêu</button><button className={type === "INCOME" ? "selected" : ""} type="button" onClick={() => setType("INCOME")}><ArrowDownLeft size={15} /> Thu nhập</button></div>
          <label className="form-field"><span>Số tiền <i>(VND)</i></span><MoneyInput autoFocus placeholder="Ví dụ: 250000" value={amount} onValueChange={setAmount} aria-invalid={Boolean(fieldErrors.amount)} aria-describedby={fieldErrors.amount ? "transaction-amount-error" : undefined} />{fieldErrors.amount && <small className="form-field-error" id="transaction-amount-error">{fieldErrors.amount}</small>}</label>
          <label className="form-field"><span>Mô tả</span><input aria-invalid={Boolean(fieldErrors.description)} aria-describedby={fieldErrors.description ? "transaction-description-error" : undefined} maxLength={120} placeholder="Ví dụ: Ăn trưa cùng đồng nghiệp" value={description} onChange={(event) => setDescription(event.target.value)} />{fieldErrors.description && <small className="form-field-error" id="transaction-description-error">{fieldErrors.description}</small>}</label>
          <div className="form-field-row"><label className="form-field"><span>Danh mục</span><select value={category} onChange={(event) => setCategory(event.target.value as Category)}>{CATEGORIES.map((item) => <option value={item} key={item}>{CATEGORY_LABEL[item]}</option>)}</select>{fieldErrors.category && <small className="form-field-error">{fieldErrors.category}</small>}</label><label className="form-field"><span>Ngày</span><input aria-invalid={Boolean(fieldErrors.date)} aria-describedby={fieldErrors.date ? "transaction-date-error" : undefined} type="date" value={date} onChange={(event) => setDate(event.target.value)} />{fieldErrors.date && <small className="form-field-error" id="transaction-date-error">{fieldErrors.date}</small>}</label></div>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="modal-actions"><button className="button button-outline" type="button" onClick={onClose}>Huỷ</button><button className="button button-primary" disabled={saving} type="submit">{saving ? "Đang lưu..." : transaction ? "Lưu thay đổi" : "Lưu giao dịch"}</button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
