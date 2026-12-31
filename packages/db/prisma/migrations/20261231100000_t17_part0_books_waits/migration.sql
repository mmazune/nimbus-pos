-- T17 part 0 (d): the books tell somebody when an act waits for a second person.
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'BOOKS_WAITS_FOR_YES';
ALTER TYPE "StaffAlertKind" ADD VALUE IF NOT EXISTS 'BOOKS_SECOND_PERSON';
