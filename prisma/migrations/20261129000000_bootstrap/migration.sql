-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "user" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "username" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT,
    "type" TEXT NOT NULL,
    "amount" DECIMAL(18,0) NOT NULL,
    "description" VARCHAR(120) NOT NULL,
    "category" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlist" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT,
    "name" VARCHAR(80) NOT NULL,
    "cost" DECIMAL(18,0) NOT NULL,
    "priority" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "saved_amount" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "notified" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
    "deadline" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishlist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_fund_lock" (
    "id" INTEGER NOT NULL,

    CONSTRAINT "finance_fund_lock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_data_owner" (
    "id" INTEGER NOT NULL,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "finance_data_owner_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_username_unique_idx" ON "user"("username");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE INDEX "transactions_date_idx" ON "transactions"("date" DESC);

-- CreateIndex
CREATE INDEX "transactions_user_date_idx" ON "transactions"("user_id", "date" DESC);

-- CreateIndex
CREATE INDEX "wishlist_created_at_idx" ON "wishlist"("created_at" DESC);

-- CreateIndex
CREATE INDEX "wishlist_user_created_at_idx" ON "wishlist"("user_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "wishlist" ADD CONSTRAINT "wishlist_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "finance_data_owner" ADD CONSTRAINT "finance_data_owner_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- Finance data constraints
ALTER TABLE "transactions"
  ADD CONSTRAINT "transactions_type_check" CHECK ("type" IN ('INCOME', 'EXPENSE')),
  ADD CONSTRAINT "transactions_amount_check" CHECK ("amount" > 0),
  ADD CONSTRAINT "transactions_description_check" CHECK (length(trim("description")) > 0),
  ADD CONSTRAINT "transactions_category_check" CHECK ("category" IN (
    'FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'BILLS', 'SALARY', 'INVESTMENT', 'OTHER'
  ));

ALTER TABLE "wishlist"
  ADD CONSTRAINT "wishlist_name_check" CHECK (length(trim("name")) > 0),
  ADD CONSTRAINT "wishlist_cost_check" CHECK ("cost" > 0),
  ADD CONSTRAINT "wishlist_priority_check" CHECK ("priority" IN ('LOW', 'MEDIUM', 'HIGH')),
  ADD CONSTRAINT "wishlist_category_check" CHECK ("category" IN (
    'FOOD', 'TRAVEL', 'HOUSEHOLD', 'TECHNOLOGY', 'FASHION', 'HEALTH', 'EDUCATION', 'ENTERTAINMENT', 'OTHER'
  )),
  ADD CONSTRAINT "wishlist_saved_amount_check" CHECK ("saved_amount" >= 0);

INSERT INTO "finance_fund_lock" ("id") VALUES (1);

CREATE OR REPLACE FUNCTION claim_legacy_finance_data()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO "finance_data_owner" ("id", "user_id")
  VALUES (1, NEW."id")
  ON CONFLICT ("id") DO NOTHING;

  UPDATE "transactions"
  SET "user_id" = (SELECT "user_id" FROM "finance_data_owner" WHERE "id" = 1)
  WHERE "user_id" IS NULL;

  UPDATE "wishlist"
  SET "user_id" = (SELECT "user_id" FROM "finance_data_owner" WHERE "id" = 1)
  WHERE "user_id" IS NULL;

  RETURN NEW;
END;
$$;

CREATE TRIGGER claim_legacy_finance_data_after_user_insert
AFTER INSERT ON "user"
FOR EACH ROW
EXECUTE FUNCTION claim_legacy_finance_data();
