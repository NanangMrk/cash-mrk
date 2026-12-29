-- CreateTable
CREATE TABLE "wallets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "animal" TEXT NOT NULL,
    "opening_balance" BIGINT NOT NULL DEFAULT 0,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "wallet_id" TEXT NOT NULL,
    "to_wallet_id" TEXT,
    "category_id" TEXT,
    "date" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "created_by" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" DATETIME,
    CONSTRAINT "transactions_wallet_id_fkey" FOREIGN KEY ("wallet_id") REFERENCES "wallets" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "transactions_to_wallet_id_fkey" FOREIGN KEY ("to_wallet_id") REFERENCES "wallets" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "transactions_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "transactions_date_idx" ON "transactions"("date");

-- CreateIndex
CREATE INDEX "transactions_wallet_id_idx" ON "transactions"("wallet_id");

-- CreateIndex
CREATE INDEX "transactions_to_wallet_id_idx" ON "transactions"("to_wallet_id");

-- Isi awal (PRD 5.11). Dijalankan sekali, jadi perubahan pengguna tidak tertimpa.
INSERT INTO "wallets" ("id", "name", "animal", "position") VALUES
  ('kas', 'Kas', 'ayam', 1),
  ('bank', 'Bank', 'gajah', 2),
  ('e-wallet', 'E-wallet', 'ikan', 3);

INSERT INTO "categories" ("id", "name", "icon", "kind", "position") VALUES
  ('keluar-makan', 'Makan', 'makan', 'keluar', 1),
  ('keluar-belanja-dapur', 'Belanja dapur', 'belanja-dapur', 'keluar', 2),
  ('keluar-belanja-campur', 'Belanja campur', 'belanja-campur', 'keluar', 3),
  ('keluar-transport', 'Transport', 'transport', 'keluar', 4),
  ('keluar-listrik-air', 'Listrik & air', 'listrik-air', 'keluar', 5),
  ('keluar-internet-pulsa', 'Internet & pulsa', 'internet-pulsa', 'keluar', 6),
  ('keluar-rumah', 'Rumah', 'rumah', 'keluar', 7),
  ('keluar-kesehatan', 'Kesehatan', 'kesehatan', 'keluar', 8),
  ('keluar-pendidikan', 'Pendidikan', 'pendidikan', 'keluar', 9),
  ('keluar-hiburan', 'Hiburan', 'hiburan', 'keluar', 10),
  ('keluar-sosial', 'Sosial', 'sosial', 'keluar', 11),
  ('keluar-lain-lain', 'Lain-lain', 'lain-lain', 'keluar', 12),
  ('masuk-gaji', 'Gaji', 'gaji', 'masuk', 1),
  ('masuk-usaha', 'Usaha', 'belanja-campur', 'masuk', 2),
  ('masuk-hadiah', 'Hadiah', 'sosial', 'masuk', 3),
  ('masuk-lain-lain', 'Lain-lain', 'lain-lain', 'masuk', 4);
