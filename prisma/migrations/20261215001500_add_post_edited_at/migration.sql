-- AlterTable
ALTER TABLE "Post" ADD COLUMN "editedAt" TIMESTAMP(3);

-- Backfill published posts that were meaningfully edited after publication
UPDATE "Post"
SET "editedAt" = "updatedAt"
WHERE "status" = 'PUBLISHED'
  AND "updatedAt" - "publishedAt" > INTERVAL '1 day';
