"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { getBudgetsAction } from "@/lib/finance-actions";
import { budgetAlertLevel, budgetUsagePercent, CATEGORY_LABEL, formatVND, isInMonth, type BudgetItem } from "@/lib/finance";
import { useFinance } from "@/components/FinanceProvider";

export function BudgetOverview() {
  const { transactions } = useFinance();
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    getBudgetsAction()
      .then((items) => { if (active) setBudgets(items); })
      .catch(() => undefined)
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, []);

  const summaries = useMemo(() => budgets.map((budget) => {
    const spent = transactions
      .filter((item) => item.type === "EXPENSE" && item.category === budget.category && isInMonth(item.date))
      .reduce((sum, item) => sum + item.amount, 0);
    const percent = budgetUsagePercent(spent, budget.monthlyLimit);
    const level = budgetAlertLevel(spent, budget.monthlyLimit);
    return { ...budget, spent, percent, level };
  }), [budgets, transactions]);

  return (
    <section className="panel budget-overview" aria-label="Ngân sách tháng này">
      <div className="panel-heading">
        <div><h2>Ngân sách tháng này</h2><p>Tiến độ chi tiêu theo từng danh mục</p></div>
        <Link className="text-link" href="/ngan-sach">Quản lý <ArrowRight size={14} /></Link>
      </div>
      {!loaded ? <div className="budget-overview-empty">Đang tải ngân sách…</div> : summaries.length === 0 ? (
        <div className="budget-overview-empty"><span>Bạn chưa đặt ngân sách cho tháng này.</span><Link className="text-link" href="/ngan-sach">Tạo ngân sách <ArrowRight size={14} /></Link></div>
      ) : (
        <div className="budget-overview-list">
          {summaries.map((item) => (
            <article className={`budget-overview-row${item.level === "exceeded" ? " budget-row-over" : item.level === "warning" ? " budget-row-warning" : ""}`} key={item.id}>
              <div className="budget-overview-heading">
                <strong>{CATEGORY_LABEL[item.category]}</strong>
                <span>{Math.round(item.percent)}%</span>
              </div>
              <div className="budget-track" role="progressbar" aria-label={`Ngân sách ${CATEGORY_LABEL[item.category]}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(Math.round(item.percent), 100)}>
                <span style={{ width: `${Math.min(item.percent, 100)}%` }} />
              </div>
              <div className="budget-overview-footer">
                <span>Đã chi {formatVND(item.spent)} / {formatVND(item.monthlyLimit)}</span>
                {item.level !== "normal" && <small><TriangleAlert size={12} /> {item.level === "exceeded" ? "Đã vượt giới hạn" : "Đã dùng từ 80%"}</small>}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
