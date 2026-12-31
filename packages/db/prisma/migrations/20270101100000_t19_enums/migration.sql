-- T19: new enum values, alone (a value added in a transaction cannot be used in the same one).
ALTER TYPE "ApprovalKind" ADD VALUE IF NOT EXISTS 'LEAVE';
ALTER TYPE "ApprovalKind" ADD VALUE IF NOT EXISTS 'SHIFT_SWAP';
ALTER TYPE "ApprovalKind" ADD VALUE IF NOT EXISTS 'GRANT';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'ACTED_ALONE';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'HANDED_TO_YOU';
