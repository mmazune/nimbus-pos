-- T16B (parts 0 to 5): stations as records, a dish's life, recipe versions, prices by day, the
-- kitchen's acts, crates and empties, open bottles, moves between stores, refusals at the gate.
-- Columns are added, never changed; every dish of before is "on the menu, not weighed".
-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN     "allergens_added" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "dish_state" "DishState" NOT NULL DEFAULT 'ON_THE_MENU',
ADD COLUMN     "is_alcohol" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "kitchen_name" TEXT,
ADD COLUMN     "photo_document_id" TEXT,
ADD COLUMN     "recipe_version_no" INTEGER,
ADD COLUMN     "rests_until" TEXT,
ADD COLUMN     "sell_hours" JSONB,
ADD COLUMN     "sent_back_once" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "state_since" TIMESTAMP(3),
ADD COLUMN     "station_id" TEXT,
ADD COLUMN     "usual_minutes" INTEGER,
ADD COLUMN     "weighed_at" TIMESTAMP(3),
ADD COLUMN     "weighed_by_id" TEXT,
ADD COLUMN     "written_by_id" TEXT;

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "allergy_read_at" TIMESTAMP(3),
ADD COLUMN     "allergy_read_by_id" TEXT,
ADD COLUMN     "menu_item_price_id" TEXT,
ADD COLUMN     "recipe_version_id" TEXT,
ADD COLUMN     "up_at" TIMESTAMP(3),
ADD COLUMN     "up_by_id" TEXT;

-- AlterTable
ALTER TABLE "kds_tickets" ADD COLUMN     "eta_at" TIMESTAMP(3),
ADD COLUMN     "first_at" TIMESTAMP(3),
ADD COLUMN     "first_by_id" TEXT,
ADD COLUMN     "first_why" TEXT,
ADD COLUMN     "moved_from_station_id" TEXT,
ADD COLUMN     "station_id" TEXT;

-- AlterTable
ALTER TABLE "inventory_items" ADD COLUMN     "allergens" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "piece_word" TEXT;

-- AlterTable
ALTER TABLE "stock_movements" ADD COLUMN     "pieces" INTEGER;

-- AlterTable
ALTER TABLE "store_requests" ADD COLUMN     "rest_at" TIMESTAMP(3),
ADD COLUMN     "rest_by_id" TEXT,
ADD COLUMN     "rest_outcome" TEXT,
ADD COLUMN     "withdrawn_at" TIMESTAMP(3),
ADD COLUMN     "withdrawn_by_id" TEXT;

-- AlterTable
ALTER TABLE "deliveries" ADD COLUMN     "draft" JSONB,
ADD COLUMN     "not_ordered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paused_at" TIMESTAMP(3),
ADD COLUMN     "second_by_id" TEXT,
ADD COLUMN     "state" TEXT NOT NULL DEFAULT 'TAKEN_IN';

-- AlterTable
ALTER TABLE "delivery_lines" ADD COLUMN     "pieces" INTEGER,
ADD COLUMN     "use_by" TEXT;

-- AlterTable
ALTER TABLE "org_settings" ADD COLUMN     "alcohol_hours" JSONB,
ADD COLUMN     "alcohol_hours_on" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "late_extra_minutes" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "night_holds_hours" INTEGER NOT NULL DEFAULT 4;

-- CreateTable
CREATE TABLE "stations" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "StationKind" NOT NULL,
    "prep_station" "PrepStation" NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "store_id" TEXT,
    "late_minutes" INTEGER,
    "printer_id" TEXT,
    "second_printer_id" TEXT,
    "screens" JSONB,
    "closed_tonight_at" TIMESTAMP(3),
    "closed_tonight_by_id" TEXT,
    "closed_tonight_day" TEXT,
    "closed_why" TEXT,
    "redirect_to_id" TEXT,
    "food_closed_at" TIMESTAMP(3),
    "last_orders_at" TIMESTAMP(3),
    "last_orders_end_at" TIMESTAMP(3),
    "put_away_at" TIMESTAMP(3),
    "put_away_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "station_events" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "station_id" TEXT NOT NULL,
    "what" TEXT NOT NULL,
    "by_id" TEXT,
    "to_id" TEXT,
    "tickets" INTEGER NOT NULL DEFAULT 0,
    "words" TEXT,
    "day" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "station_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dish_state_moves" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "from_state" "DishState",
    "to_state" "DishState" NOT NULL,
    "version_no" INTEGER,
    "by_id" TEXT,
    "words" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dish_state_moves_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_versions" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "version_no" INTEGER NOT NULL,
    "kind" "RecipeVersionKind" NOT NULL DEFAULT 'FROM_NOW_ON',
    "state" "RecipeVersionState" NOT NULL DEFAULT 'WRITTEN',
    "written_by_id" TEXT NOT NULL,
    "words" TEXT,
    "head_chef_by_id" TEXT,
    "head_chef_at" TIMESTAMP(3),
    "sent_back_why" TEXT,
    "sent_back_by_id" TEXT,
    "sent_back_at" TIMESTAMP(3),
    "cost_before" DECIMAL(18,2),
    "cost_then" DECIMAL(18,2),
    "answered_by_id" TEXT,
    "answered_at" TIMESTAMP(3),
    "live_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_version_lines" (
    "id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "inventory_item_id" TEXT NOT NULL,
    "amount" DECIMAL(18,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "weight_word" "WeightWord" NOT NULL DEFAULT 'AS_BOUGHT',
    "yield_percent" DECIMAL(9,2),
    "amount_base" INTEGER NOT NULL,
    "note" TEXT,

    CONSTRAINT "recipe_version_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recipe_weighings" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "version_id" TEXT NOT NULL,
    "weighed_by_id" TEXT NOT NULL,
    "parts" JSONB NOT NULL,
    "off_by_percent" DECIMAL(9,2),
    "words" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recipe_weighings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "menu_item_prices" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "menu_item_id" TEXT NOT NULL,
    "serving_id" TEXT,
    "option_id" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'TABLE',
    "kind" "PriceKind" NOT NULL DEFAULT 'NORMAL',
    "state" "PriceState" NOT NULL DEFAULT 'STARTING',
    "amount" DECIMAL(18,2) NOT NULL,
    "starts_on_day" TEXT NOT NULL,
    "ends_on_day" TEXT,
    "recipe_cost_then" DECIMAL(18,2),
    "move_percent" DECIMAL(9,2),
    "set_by_id" TEXT NOT NULL,
    "words" TEXT,
    "approval_request_id" TEXT,
    "answered_by_id" TEXT,
    "answered_at" TIMESTAMP(3),
    "live_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),
    "taken_back_by_id" TEXT,
    "taken_back_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "menu_item_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "station_questions" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "ticket_id" TEXT NOT NULL,
    "order_item_id" TEXT,
    "kind" TEXT NOT NULL,
    "asked_by_id" TEXT,
    "answer" TEXT,
    "minutes" INTEGER,
    "answered_by_id" TEXT,
    "answered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "station_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crate_kinds" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "supplier_id" TEXT,
    "supplier_name" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pieces_in_crate" INTEGER NOT NULL,
    "deposit_per_crate" DECIMAL(18,2) NOT NULL,
    "deposit_per_piece" DECIMAL(18,2),
    "starts_on" TEXT NOT NULL,
    "set_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crate_kinds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crate_moves" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "crate_kind_id" TEXT NOT NULL,
    "kind" "CrateMoveKind" NOT NULL,
    "crates" INTEGER NOT NULL,
    "pieces" INTEGER NOT NULL DEFAULT 0,
    "value" DECIMAL(18,2) NOT NULL,
    "delivery_id" TEXT,
    "business_day" TEXT,
    "by_id" TEXT NOT NULL,
    "second_by_id" TEXT,
    "who_lost_it" TEXT,
    "words" TEXT,
    "event_key" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crate_moves_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "open_bottles" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "inventory_item_id" TEXT NOT NULL,
    "kind" "OpenBottleKind" NOT NULL DEFAULT 'BOTTLE',
    "state" "OpenBottleState" NOT NULL DEFAULT 'OPEN',
    "opened_by_id" TEXT NOT NULL,
    "opened_at" TIMESTAMP(3) NOT NULL,
    "level_percent" DECIMAL(5,2),
    "level_at" TIMESTAMP(3),
    "level_by_id" TEXT,
    "ended_by_id" TEXT,
    "ended_at" TIMESTAMP(3),
    "next_id" TEXT,
    "words" TEXT,
    "business_day" TEXT,

    CONSTRAINT "open_bottles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bottle_substitutions" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "order_item_id" TEXT,
    "ordered_item_id" TEXT NOT NULL,
    "poured_item_id" TEXT NOT NULL,
    "amount_base" INTEGER NOT NULL,
    "by_id" TEXT NOT NULL,
    "words" TEXT,
    "business_day" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bottle_substitutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "from_store_id" TEXT NOT NULL,
    "to_store_id" TEXT NOT NULL,
    "state" "TransferState" NOT NULL DEFAULT 'ON_ITS_WAY',
    "lines" JSONB NOT NULL,
    "sent_by_id" TEXT NOT NULL,
    "sent_at" TIMESTAMP(3) NOT NULL,
    "received_by_id" TEXT,
    "received_at" TIMESTAMP(3),
    "words" TEXT,
    "business_day" TEXT,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gate_refusals" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "branch_id" TEXT NOT NULL,
    "delivery_id" TEXT,
    "supplier_name" TEXT NOT NULL,
    "inventory_item_id" TEXT,
    "what" TEXT NOT NULL,
    "amount_base" INTEGER,
    "why" TEXT NOT NULL,
    "photo_document_id" TEXT,
    "by_id" TEXT NOT NULL,
    "business_day" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gate_refusals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stations_org_id_idx" ON "stations"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "stations_branch_id_code_key" ON "stations"("branch_id", "code");

-- CreateIndex
CREATE INDEX "station_events_station_id_at_idx" ON "station_events"("station_id", "at");

-- CreateIndex
CREATE INDEX "dish_state_moves_menu_item_id_at_idx" ON "dish_state_moves"("menu_item_id", "at");

-- CreateIndex
CREATE INDEX "recipe_versions_branch_id_state_idx" ON "recipe_versions"("branch_id", "state");

-- CreateIndex
CREATE UNIQUE INDEX "recipe_versions_menu_item_id_version_no_key" ON "recipe_versions"("menu_item_id", "version_no");

-- CreateIndex
CREATE INDEX "recipe_version_lines_version_id_idx" ON "recipe_version_lines"("version_id");

-- CreateIndex
CREATE INDEX "recipe_weighings_menu_item_id_idx" ON "recipe_weighings"("menu_item_id");

-- CreateIndex
CREATE INDEX "menu_item_prices_menu_item_id_channel_state_idx" ON "menu_item_prices"("menu_item_id", "channel", "state");

-- CreateIndex
CREATE INDEX "menu_item_prices_branch_id_starts_on_day_idx" ON "menu_item_prices"("branch_id", "starts_on_day");

-- CreateIndex
CREATE INDEX "station_questions_ticket_id_idx" ON "station_questions"("ticket_id");

-- CreateIndex
CREATE UNIQUE INDEX "crate_kinds_branch_id_supplier_name_name_key" ON "crate_kinds"("branch_id", "supplier_name", "name");

-- CreateIndex
CREATE UNIQUE INDEX "crate_moves_event_key_key" ON "crate_moves"("event_key");

-- CreateIndex
CREATE INDEX "crate_moves_crate_kind_id_at_idx" ON "crate_moves"("crate_kind_id", "at");

-- CreateIndex
CREATE INDEX "open_bottles_store_id_state_idx" ON "open_bottles"("store_id", "state");

-- CreateIndex
CREATE INDEX "stock_transfers_branch_id_state_idx" ON "stock_transfers"("branch_id", "state");

-- AddForeignKey
ALTER TABLE "recipe_version_lines" ADD CONSTRAINT "recipe_version_lines_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "recipe_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ── T16B part 2: the four stations of before become records, in every branch, same codes ──
INSERT INTO "stations" ("id", "org_id", "branch_id", "code", "name", "kind", "prep_station", "sort_order", "store_id", "created_at", "updated_at")
SELECT 't16bst_' || md5(b."id" || s.code), b."organization_id", b."id", s.code, s.name, s.kind::"StationKind", s.code::"PrepStation", s.ord,
       (SELECT ss."store_id" FROM "station_stores" ss WHERE ss."branch_id" = b."id" AND ss."station"::text = s.code LIMIT 1),
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  FROM "branches" b
 CROSS JOIN (VALUES ('KITCHEN', 'Kitchen', 'FOOD', 1), ('BAR', 'Bar', 'DRINKS', 2),
                    ('COLD_KITCHEN', 'Cold kitchen', 'FOOD', 3), ('DESSERT', 'Desserts', 'FOOD', 4)) AS s(code, name, kind, ord)
ON CONFLICT DO NOTHING;

UPDATE "menu_items" m SET "station_id" = st."id"
  FROM "stations" st
 WHERE st."branch_id" = m."branch_id" AND st."code" = m."station"::text AND m."station_id" IS NULL;

UPDATE "kds_tickets" t SET "station_id" = st."id"
  FROM "stations" st
 WHERE st."branch_id" = t."branch_id" AND st."code" = t."station" AND t."station_id" IS NULL;

-- ── T16B part 3 (T16B-D2): every dish of before is on the menu, not weighed; one put away rests ──
UPDATE "menu_items" SET "dish_state" = CASE WHEN "is_active" THEN 'ON_THE_MENU'::"DishState" ELSE 'RESTING'::"DishState" END,
                        "state_since" = "updated_at";

-- Its price of today is its first price row, live since the day it was made.
INSERT INTO "menu_item_prices" ("id", "org_id", "branch_id", "menu_item_id", "channel", "kind", "state", "amount",
                                "starts_on_day", "set_by_id", "words", "live_at", "created_at")
SELECT 't16bpr_' || md5(m."id"), m."org_id", m."branch_id", m."id", 'TABLE', 'NORMAL', 'LIVE', m."price",
       to_char((m."created_at" AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Kampala') - interval '5 hours', 'YYYY-MM-DD'),
       'migration', 'The price it had before T16B', m."created_at", CURRENT_TIMESTAMP
  FROM "menu_items" m
ON CONFLICT DO NOTHING;

-- Its recipe of today is version 1, live (the base rows: not a serving's, not a choice's).
INSERT INTO "recipe_versions" ("id", "org_id", "branch_id", "menu_item_id", "version_no", "kind", "state", "written_by_id",
                               "words", "live_at", "created_at")
SELECT DISTINCT ON (r."menu_item_id") 't16brv_' || md5(r."menu_item_id"), r."org_id", r."branch_id", r."menu_item_id", 1,
       'FROM_NOW_ON', 'LIVE', 'migration', 'The recipe it had before T16B', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
  FROM "recipe_ingredients" r
 WHERE r."menu_item_serving_id" IS NULL AND r."modifier_option_id" IS NULL
ON CONFLICT DO NOTHING;

INSERT INTO "recipe_version_lines" ("id", "version_id", "inventory_item_id", "amount", "unit", "weight_word", "yield_percent", "amount_base", "note")
SELECT 't16brl_' || md5(r."id"), 't16brv_' || md5(r."menu_item_id"), r."inventory_item_id", r."qty_per_unit", r."unit", 'AS_BOUGHT',
       CASE WHEN r."waste_pct" > 0 THEN 100 - r."waste_pct" ELSE NULL END, COALESCE(r."amount_base", 0), r."notes"
  FROM "recipe_ingredients" r
 WHERE r."menu_item_serving_id" IS NULL AND r."modifier_option_id" IS NULL
ON CONFLICT DO NOTHING;

UPDATE "menu_items" m SET "recipe_version_no" = 1
 WHERE EXISTS (SELECT 1 FROM "recipe_versions" v WHERE v."menu_item_id" = m."id");

INSERT INTO "dish_state_moves" ("id", "org_id", "branch_id", "menu_item_id", "from_state", "to_state", "version_no", "by_id", "words", "at")
SELECT 't16bdm_' || md5(m."id"), m."org_id", m."branch_id", m."id", NULL, m."dish_state", m."recipe_version_no", NULL,
       CASE WHEN m."dish_state" = 'ON_THE_MENU' THEN 'On the menu before T16B, not weighed' ELSE 'Off the menu before T16B: resting' END,
       CURRENT_TIMESTAMP
  FROM "menu_items" m
ON CONFLICT DO NOTHING;

-- ── T16B parts 3 and 5: the stamp of the day on the new tables that carry one ──
CREATE TRIGGER "crate_moves_stamp_day" BEFORE INSERT ON "crate_moves"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "stock_transfers_stamp_day" BEFORE INSERT ON "stock_transfers"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "gate_refusals_stamp_day" BEFORE INSERT ON "gate_refusals"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "open_bottles_stamp_day" BEFORE INSERT ON "open_bottles"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
CREATE TRIGGER "bottle_substitutions_stamp_day" BEFORE INSERT ON "bottle_substitutions"
  FOR EACH ROW EXECUTE FUNCTION t21a_stamp_day();
