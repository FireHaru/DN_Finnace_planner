ALTER TABLE "transactions"
  ADD COLUMN "recurring_id" TEXT,
  ADD COLUMN "recurring_month" DATE;

CREATE TABLE "budgets" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "monthly_limit" DECIMAL(18,0) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "budgets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "budgets_monthly_limit_check" CHECK ("monthly_limit" > 0),
  CONSTRAINT "budgets_category_check" CHECK ("category" IN ('FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'BILLS', 'SALARY', 'INVESTMENT', 'OTHER'))
);
CREATE UNIQUE INDEX "budgets_user_category_unique" ON "budgets"("user_id", "category");
CREATE INDEX "budgets_user_id_idx" ON "budgets"("user_id");
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE TABLE "recurring_transactions" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "amount" DECIMAL(18,0) NOT NULL,
  "description" VARCHAR(120) NOT NULL,
  "category" TEXT NOT NULL,
  "day_of_month" INTEGER NOT NULL,
  "start_date" DATE NOT NULL,
  "last_generated_month" DATE,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recurring_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recurring_transactions_type_check" CHECK ("type" IN ('INCOME', 'EXPENSE')),
  CONSTRAINT "recurring_transactions_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "recurring_transactions_day_check" CHECK ("day_of_month" BETWEEN 1 AND 31),
  CONSTRAINT "recurring_transactions_description_check" CHECK (length(trim("description")) > 0),
  CONSTRAINT "recurring_transactions_category_check" CHECK ("category" IN ('FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'BILLS', 'SALARY', 'INVESTMENT', 'OTHER'))
);
CREATE INDEX "recurring_transactions_user_active_idx" ON "recurring_transactions"("user_id", "active");
ALTER TABLE "recurring_transactions" ADD CONSTRAINT "recurring_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_recurring_id_fkey" FOREIGN KEY ("recurring_id") REFERENCES "recurring_transactions"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
CREATE UNIQUE INDEX "transactions_recurring_month_unique" ON "transactions"("recurring_id", "recurring_month");
