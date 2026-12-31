-- L1 part 7: who may. The Auditor reads the books and does nothing (docs/direction/v3/13 part 3,
-- row 17; the dated assignment is T42's). Rights themselves live in packages/db/prisma/rights.ts
-- and the seed gives them; this migration only adds the job role.
ALTER TYPE "JobRole" ADD VALUE IF NOT EXISTS 'AUDITOR';
