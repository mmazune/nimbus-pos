-- T17 part 3: the sign-in address keeps when it last changed, by whom, and the one before.
-- A reset is never mailed to an address changed in the last 24 hours by anyone but its owner.
ALTER TABLE "users"
  ADD COLUMN "email_changed_at" TIMESTAMP(3),
  ADD COLUMN "email_changed_by_id" TEXT,
  ADD COLUMN "previous_email" TEXT;

-- The three go together: a change says when and by whom, and the address before it.
ALTER TABLE "users" ADD CONSTRAINT "users_email_change_whole"
  CHECK ((email_changed_at IS NULL) = (email_changed_by_id IS NULL)
     AND (email_changed_at IS NULL) = (previous_email IS NULL));
