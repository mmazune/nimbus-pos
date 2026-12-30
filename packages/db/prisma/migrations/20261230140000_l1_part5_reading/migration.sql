-- L1 part 5: reading. The kept balances (account_balances, migration 20261230130000) answer the
-- trial balance and one account; the nightly check adds the lines up again and, when they differ,
-- raises one alert to the accountant and the owner.
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'BOOKS_DIFFER';

-- One account's lines between two days, in order: by account, then the entry's date.
CREATE INDEX IF NOT EXISTS "journal_lines_account_id_journal_entry_id_idx" ON "journal_lines"("account_id", "journal_entry_id");
