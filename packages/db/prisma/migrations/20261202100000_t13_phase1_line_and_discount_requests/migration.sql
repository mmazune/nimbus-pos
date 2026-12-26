-- T13 phase 1 — asking for permission. A waiter or cashier asks for a void of a sent line or a
-- discount; a supervisor answers (PIN on the asking device, or from Approvals). Additive only:
-- two new kinds of request. Nothing else changes; the new values are not used in this file.
ALTER TYPE "ApprovalKind" ADD VALUE IF NOT EXISTS 'VOID_LINE';
ALTER TYPE "ApprovalKind" ADD VALUE IF NOT EXISTS 'DISCOUNT';
