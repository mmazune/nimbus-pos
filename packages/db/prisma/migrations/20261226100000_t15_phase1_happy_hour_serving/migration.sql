-- T15 phase 1 (b): a happy-hour window may name one serving of the item (a tot, a double, a
-- bottle), with its own happy price. Null keeps today's meaning: the item sold without a serving.
-- Additive only: one nullable column, no rows changed.
ALTER TABLE "happy_hours" ADD COLUMN "menu_item_serving_id" TEXT;
