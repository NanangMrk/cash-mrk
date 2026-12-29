-- CreateTable
CREATE TABLE "budgets" (
    "category_id" TEXT NOT NULL,
    "from_period" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,

    PRIMARY KEY ("category_id", "from_period"),
    CONSTRAINT "budgets_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
