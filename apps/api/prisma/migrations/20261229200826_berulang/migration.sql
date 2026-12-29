-- AlterTable
ALTER TABLE "transactions" ADD COLUMN "due_date" TEXT;
ALTER TABLE "transactions" ADD COLUMN "recurring_id" TEXT;

-- CreateTable
CREATE TABLE "recurring_rules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "wallet_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "every" TEXT NOT NULL,
    "start_date" TEXT NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "recurring_rules_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallets" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "recurring_rules_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "recurring_skips" (
    "rule_id" TEXT NOT NULL,
    "due_date" TEXT NOT NULL,

    PRIMARY KEY ("rule_id", "due_date"),
    CONSTRAINT "recurring_skips_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "recurring_rules" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Satu jatuh tempo hanya punya satu catatan yang hidup, juga saat dua orang mengonfirmasi bersamaan. Prisma tidak mengenal indeks bersyarat, jadi ditulis di sini.
CREATE UNIQUE INDEX "transactions_jatuh_tempo_key" ON "transactions"("recurring_id", "due_date") WHERE "deleted_at" IS NULL;
