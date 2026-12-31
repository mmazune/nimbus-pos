-- T17 part 3: messages that really leave. One outbox, written in the same transaction as the act,
-- sent later by the runner. Not the accounting outbox (PostingEvent is L2's).

CREATE TYPE "OutboxChannel" AS ENUM ('EMAIL', 'SMS', 'SLACK');
CREATE TYPE "OutboxKind" AS ENUM ('INVITATION', 'PASSWORD_RESET', 'DIGEST', 'ALERT', 'NOTICE');
CREATE TYPE "OutboxState" AS ENUM ('WAITING', 'SENT', 'FAILED', 'DROPPED');

CREATE TABLE "outbox_messages" (
    "id" TEXT NOT NULL,
    "org_id" TEXT,
    "branch_id" TEXT,
    "channel" "OutboxChannel" NOT NULL,
    "kind" "OutboxKind" NOT NULL,
    "to_address" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    -- The text as stored: where a link goes it says {{link}}; the link itself is never stored.
    "body" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "link_kind" TEXT,
    "link_subject_id" TEXT,
    "source_type" TEXT,
    "source_id" TEXT,
    "state" "OutboxState" NOT NULL DEFAULT 'WAITING',
    "waiting_reason" TEXT,
    "tries" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "next_try_at" TIMESTAMP(3),
    "lock_until" TIMESTAMP(3),
    "provider" TEXT,
    "provider_id" TEXT,
    "sent_at" TIMESTAMP(3),
    "dropped_reason" TEXT,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "outbox_messages_pkey" PRIMARY KEY ("id"),
    -- Nothing is SENT that did not leave: a sent message carries the provider's own id.
    CONSTRAINT "outbox_messages_sent_check" CHECK ("state" <> 'SENT' OR ("provider_id" IS NOT NULL AND "sent_at" IS NOT NULL)),
    -- No link and no token is ever stored.
    CONSTRAINT "outbox_messages_no_token_check" CHECK ("body" !~* '(token=|inv_[0-9a-f]{8}|prt_[0-9a-f]{8})')
);
CREATE UNIQUE INDEX "outbox_messages_key_key" ON "outbox_messages"("key");
CREATE INDEX "outbox_messages_state_next_try_at_idx" ON "outbox_messages"("state", "next_try_at");
CREATE INDEX "outbox_messages_org_id_state_created_at_idx" ON "outbox_messages"("org_id", "state", "created_at");
CREATE INDEX "outbox_messages_link_kind_link_subject_id_idx" ON "outbox_messages"("link_kind", "link_subject_id");

CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "outbox_messages" FOR EACH ROW EXECUTE FUNCTION t16a_change_line();

-- An alert delivery now goes through the outbox and points at its message.
ALTER TABLE "alert_deliveries" ADD COLUMN "outbox_message_id" TEXT;
-- Old deliveries the pretend sender marked SENT are marked as never sent (next migration: a new
-- enum value cannot be used in the transaction that adds it).
ALTER TYPE "AlertDeliveryStatus" ADD VALUE IF NOT EXISTS 'NEVER_SENT';
