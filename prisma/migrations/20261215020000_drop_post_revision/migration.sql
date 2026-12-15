-- DropForeignKey
ALTER TABLE "Post" DROP CONSTRAINT IF EXISTS "Post_revisionOfId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "Post_revisionOfId_key";

-- AlterTable
ALTER TABLE "Post" DROP COLUMN IF EXISTS "revisionOfId";
