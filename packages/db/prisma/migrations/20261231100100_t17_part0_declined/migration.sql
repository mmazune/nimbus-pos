-- T17 part 0 (T17-D13): the owner's "no" to an entry that waits for a yes. The draft stays (nothing
-- is removed) and says who declined it, when and why; a declined draft never posts. A turning back
-- that was declined lets go of the entry it pointed at, so it can be turned back another day.
ALTER TABLE "journal_entries"
  ADD COLUMN "declined_at" TIMESTAMP(3),
  ADD COLUMN "declined_by_id" TEXT,
  ADD COLUMN "declined_why" TEXT;

ALTER TABLE "journal_entries"
  ADD CONSTRAINT "journal_entries_declined_stays_draft"
    CHECK ("declined_at" IS NULL OR ("status" = 'DRAFT' AND "declined_by_id" IS NOT NULL AND "declined_why" IS NOT NULL)),
  -- G-10 for the "no" as for the yes: never the one who wrote it.
  ADD CONSTRAINT "journal_entries_declined_by_another"
    CHECK ("declined_by_id" IS NULL OR "maker_id" IS NULL OR "declined_by_id" <> "maker_id");
