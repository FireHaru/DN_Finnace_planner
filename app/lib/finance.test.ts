import { describe, expect, it } from "vitest";
import {
  availableBalanceOf,
  formatMoneyInput,
  isInMonth,
  localDateInputValue,
  moneyInputValue,
  monthlySavingNeeded,
  newlyReachedMilestones,
  transactionSchema,
  wishlistSchema,
  type Transaction,
} from "./finance";

describe("money input formatting", () => {
  it("adds dot separators for each group of three digits", () => {
    expect(formatMoneyInput("1234567890")).toBe("1.234.567.890");
  });

  it("keeps the submitted amount numeric", () => {
    expect(moneyInputValue("1.234.567")).toBe("1234567");
  });
});

describe("isInMonth", () => {
  it("matches the previous month across a year boundary", () => {
    expect(isInMonth("2025-12-31", -1, new Date(2026, 0, 10))).toBe(true);
  });

  describe("availableBalanceOf", () => {
    it("subtracts money allocated to goals from the transaction balance", () => {
      const transactions: Transaction[] = [
        { id: "income", type: "INCOME", amount: 100_000, description: "Lương", category: "SALARY", date: "2026-11-01" },
        { id: "expense", type: "EXPENSE", amount: 25_000, description: "Ăn trưa", category: "FOOD", date: "2026-11-02" },
      ];
      const wishlist = [
        { savedAmount: 15_000 },
        { savedAmount: 20_000 },
      ];

      expect(availableBalanceOf(transactions, wishlist)).toBe(40_000);
    });
  });

  describe("savings milestones", () => {
    it("reports all milestones crossed by a balance increase", () => {
      expect(newlyReachedMilestones(40, 100, 100)).toEqual([50, 75, 100]);
    });

    it("does not repeat notified milestones or report a decrease", () => {
      expect(newlyReachedMilestones(40, 100, 100, [50])).toEqual([75, 100]);
      expect(newlyReachedMilestones(100, 40, 100)).toEqual([]);
    });

    it("does not report thresholds that were already passed before the change", () => {
      expect(newlyReachedMilestones(80, 90, 100)).toEqual([]);
    });
  });

  describe("monthlySavingNeeded", () => {
    it("divides the remaining target by the number of calendar months left", () => {
      expect(monthlySavingNeeded(1_000, 200, "2027-01-15", new Date(2026, 10, 29))).toBe(400);
    });

    it("returns null for an expired target and zero for a fully funded target", () => {
      expect(monthlySavingNeeded(1_000, 0, "2026-11-28", new Date(2026, 10, 29))).toBeNull();
      expect(monthlySavingNeeded(1_000, 1_000, "2026-12-01", new Date(2026, 10, 29))).toBe(0);
    });
  });

  describe("finance form validation", () => {
    it("rejects fractional VND amounts and descriptions over 120 characters", () => {
      const base = { type: "EXPENSE", amount: "12.5", description: "Ăn trưa", category: "FOOD", date: "2026-11-29" };
      expect(transactionSchema.safeParse(base).success).toBe(false);
      expect(transactionSchema.safeParse({ ...base, amount: "12500", description: "x".repeat(121) }).success).toBe(false);
    });

    it("requires a valid deadline for a savings goal", () => {
      const goal = { name: "Laptop", cost: "20000000", priority: "HIGH", category: "TECHNOLOGY" };
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);
      expect(wishlistSchema.safeParse(goal).success).toBe(false);
      expect(wishlistSchema.safeParse({ ...goal, deadline: localDateInputValue(futureDate) }).success).toBe(true);
    });
  });
});
