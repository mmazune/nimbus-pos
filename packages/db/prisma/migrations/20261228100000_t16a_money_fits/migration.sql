-- T16A part 0: money fits. Every money column becomes numeric(18,2), which holds
-- UGX 1,000,000,000,000 many times over. Scores, ratings and percentages stay as they are.
-- Widening a numeric keeps every value; no row changes.
ALTER TABLE "anomaly_rules"
  ALTER COLUMN "threshold_value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "approval_requests"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "ar_credit_notes"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "applied_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "remaining_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "ar_receipts"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "remaining_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "bank_reconciliations"
  ALTER COLUMN "statement_balance" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "matched_total" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "bank_statement_lines"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "bank_statements"
  ALTER COLUMN "opening_balance" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "closing_balance" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "bill_prints"
  ALTER COLUMN "total" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "branch_budget_rollups"
  ALTER COLUMN "total_budget" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "total_actual" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "total_variance" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "budget_lines"
  ALTER COLUMN "budget_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "actual_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "variance_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "budgets"
  ALTER COLUMN "total_budget" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "cash_movements"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "compensation_profiles"
  ALTER COLUMN "base_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "credit_notes"
  ALTER COLUMN "total_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "applied_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "remaining_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "customer_accounts"
  ALTER COLUMN "credit_limit" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "open_balance" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "discounts"
  ALTER COLUMN "value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "employment_contracts"
  ALTER COLUMN "salary_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "event_bookings"
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "deposit_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "event_ticket_classes"
  ALTER COLUMN "price" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "franchise_kpi_snapshots"
  ALTER COLUMN "value" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "previous_value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "happy_hours"
  ALTER COLUMN "price" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "inter_branch_transfers"
  ALTER COLUMN "estimated_value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "invoice_lines"
  ALTER COLUMN "unit_price" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "tax_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "line_total" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "invoices"
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "tax_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "total_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "outstanding_balance" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "journal_entries"
  ALTER COLUMN "total_debit" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "total_credit" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "journal_lines"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "kpi_snapshots"
  ALTER COLUMN "gross_sales" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "net_sales" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "payment_cash" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "payment_card" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "payment_momo" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "refunds_total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "avg_order_value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "manual_bank_entries"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "menu_item_servings"
  ALTER COLUMN "price" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "menu_items"
  ALTER COLUMN "price" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "offer_price" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "modifier_options"
  ALTER COLUMN "price_delta" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "order_items"
  ALTER COLUMN "price" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "cost_unit" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "cost_total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "margin_total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "normal_price" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "offer_base_price" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "orders"
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "tax" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "discount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "service_charge" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "org_settings"
  ALTER COLUMN "discount_approval_threshold" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "till_variance_limit" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "waste_value_limit" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "count_variance_value" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "open_item_cap" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "pay_components"
  ALTER COLUMN "default_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "pay_runs"
  ALTER COLUMN "gross_total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "net_total" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "pay_slips"
  ALTER COLUMN "gross_pay" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "total_deductions" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "net_pay" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "payment_intents"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "requested_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "confirmed_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "payments"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "tendered" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "change_given" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "payroll_adjustments"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "pending_payment_intents"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "period_close_runs"
  ALTER COLUMN "retained_earnings_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "income_total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "expense_total" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "pesapal_transactions"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "plans"
  ALTER COLUMN "price_monthly" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "price_annual" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "procurement_suggestions"
  ALTER COLUMN "estimated_unit_cost" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "estimated_total_cost" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "public_events"
  ALTER COLUMN "price_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "receipt_allocations"
  ALTER COLUMN "allocated_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "recurring_bill_profiles"
  ALTER COLUMN "expected_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "refunds"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "reservation_deposits"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "reservations"
  ALTER COLUMN "deposit_required" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "risk_thresholds"
  ALTER COLUMN "value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "shift_close_summaries"
  ALTER COLUMN "gross_sales" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "cash_sales" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "momo_sales" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "card_sales" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "refund_cash_out" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "safe_drop_total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "pickup_total" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "expected_cash" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "counted_cash" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "variance" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "stock_batches"
  ALTER COLUMN "unit_cost" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "stock_count_lines"
  ALTER COLUMN "value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "stock_movements"
  ALTER COLUMN "value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "store_request_lines"
  ALTER COLUMN "short_value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "till_sessions"
  ALTER COLUMN "opening_float" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "expected_cash" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "counted_cash" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "variance" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "tips"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "usage_meters"
  ALTER COLUMN "current_value" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "limit_value" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "vendor_bill_lines"
  ALTER COLUMN "unit_price" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "tax_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "line_total" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "vendor_bills"
  ALTER COLUMN "subtotal" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "tax_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "total_amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "outstanding_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "vendor_payment_allocations"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "vendor_payments"
  ALTER COLUMN "amount" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "remaining_amount" SET DATA TYPE DECIMAL(18,2);
ALTER TABLE "waste_benchmark_snapshots"
  ALTER COLUMN "waste_value" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "theoretical_cogs" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "actual_cogs" SET DATA TYPE DECIMAL(18,2),
  ALTER COLUMN "variance_amount" SET DATA TYPE DECIMAL(18,2);
