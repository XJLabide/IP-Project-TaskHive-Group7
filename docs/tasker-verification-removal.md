# Tasker ID removal rollout

Tasker ID collection, review, appeals, and assignment gates have been removed.
Firebase email verification and the basic profile requirements remain.

For each deployed environment, use this order:

1. Provide `DATABASE_URL`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` to `node scripts/remove-tasker-verification-documents.mjs`. Provide Cloudinary credentials too if the verification table contains legacy Cloudinary document IDs. The script deletes those images, empties the private Supabase bucket through the Storage API, then deletes the bucket. Do not delete Storage object rows directly in SQL; that leaves object bytes orphaned.
2. Run the new Prisma migration. It drops the TaskerVerification table and its enums, and maps legacy `PENDING_VERIFICATION` accounts to `ACTIVE`. The separate `User.emailVerified` field remains.
3. Apply the new Supabase migration. It refuses to drop the bucket metadata while objects remain.
4. Remove `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` from deployment settings if no other feature uses them. Keep `DATABASE_URL` and any Cloudinary credentials used by other uploads.

The historical migrations that created Tasker verification remain so fresh databases can replay the migration chain. The new migrations remove the feature at the end of that chain. An environment without Storage or database credentials cannot have its existing documents deleted by this checkout alone.
