-- T15 (RF B1): one mobile-money payment per provider reference on a bill. The callback already
-- settles an intent once under the order lock; this index makes a second row impossible even if
-- two writers ever got past it. Partial: only MOMO rows that carry a reference.
CREATE UNIQUE INDEX "payments_momo_order_reference_key"
  ON "payments" ("order_id", "transaction_id")
  WHERE "method" = 'MOMO' AND "transaction_id" IS NOT NULL;
