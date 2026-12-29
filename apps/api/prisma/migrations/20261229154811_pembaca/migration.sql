-- CreateTable
CREATE TABLE "ai_providers" (
    "provider" TEXT NOT NULL PRIMARY KEY,
    "model" TEXT NOT NULL,
    "key_encrypted" TEXT NOT NULL,
    "key_end" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false
);
