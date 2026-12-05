-- Run scripts/remove-tasker-verification-documents.mjs before this migration so
-- legacy authenticated Cloudinary images can still be located from their IDs.
DROP TABLE IF EXISTS "TaskerVerification";
DROP TYPE IF EXISTS "VerificationAppealStatus";
DROP TYPE IF EXISTS "VerificationStatus";

-- Account email verification remains in "User"."emailVerified". The legacy
-- pending status is retired without removing any user accounts.
ALTER TABLE "User" ALTER COLUMN "status" DROP DEFAULT;
ALTER TYPE "UserStatus" RENAME TO "UserStatus_old";
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
ALTER TABLE "User" ALTER COLUMN "status" TYPE "UserStatus"
  USING (CASE WHEN "status"::text = 'PENDING_VERIFICATION' THEN 'ACTIVE' ELSE "status"::text END)::"UserStatus";
ALTER TABLE "User" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';
DROP TYPE "UserStatus_old";
