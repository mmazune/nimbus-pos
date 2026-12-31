-- L1 part 1: the chart. Every company has the 222 accounts of books/chart_of_accounts.csv and
-- 6325 "Kitchen and bar supplies used", with type, normal side, sub-ledger, who may write by hand,
-- tax code and the lines of the statements. A new company gets it when it is made (a trigger, so
-- every way a company is made gets it). An account in use is renamed or rested, never deleted, and
-- its type cannot change once it has a line. Old accounts are mapped onto the chart and rested.

-- ── The accounts table grows ──
ALTER TABLE "accounts" ADD COLUMN "legal_entity_id" TEXT,
  ADD COLUMN "formal_name" TEXT,
  ADD COLUMN "subtype" TEXT,
  ADD COLUMN "normal_side" "JournalLineDirection",
  ADD COLUMN "posted_by_rules" TEXT,
  ADD COLUMN "sub_ledger" TEXT,
  ADD COLUMN "required_labels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "tax_key" TEXT,
  ADD COLUMN "default_tax_code_id" TEXT,
  ADD COLUMN "currency_code" TEXT NOT NULL DEFAULT 'UGX',
  ADD COLUMN "management_line" TEXT,
  ADD COLUMN "statutory_line" TEXT,
  ADD COLUMN "balance_line" TEXT,
  ADD COLUMN "cash_flow_line" TEXT,
  ADD COLUMN "income_tax_note" TEXT,
  ADD COLUMN "chart_note" TEXT,
  ADD COLUMN "role" TEXT,
  ADD COLUMN "merged_into_id" TEXT,
  ADD COLUMN "archived_at" TIMESTAMP(3);

-- Unique per company. Old accounts (no company) stay unique among themselves in their organisation.
DROP INDEX "accounts_org_id_code_key";
CREATE UNIQUE INDEX "accounts_legal_entity_id_code_key" ON "accounts"("legal_entity_id", "code");
CREATE UNIQUE INDEX "accounts_org_id_code_old_key" ON "accounts"("org_id", "code") WHERE "legal_entity_id" IS NULL;
CREATE INDEX "accounts_legal_entity_id_role_idx" ON "accounts"("legal_entity_id", "role");

ALTER TABLE "accounts" ADD CONSTRAINT "accounts_legal_entity_id_fkey" FOREIGN KEY ("legal_entity_id")
  REFERENCES "legal_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_default_tax_code_id_fkey" FOREIGN KEY ("default_tax_code_id")
  REFERENCES "tax_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_merged_into_id_fkey" FOREIGN KEY ("merged_into_id")
  REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_not_merged_into_itself" CHECK ("merged_into_id" IS NULL OR "merged_into_id" <> "id");

-- ── The template ──
CREATE TABLE "chart_template" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "formal_name" TEXT,
    "account_type" "AccountType" NOT NULL,
    "subtype" TEXT,
    "normal_side" "JournalLineDirection" NOT NULL,
    "posted_by_rules" TEXT,
    "allow_manual_posting" BOOLEAN NOT NULL,
    "sub_ledger" TEXT,
    "required_labels" TEXT[] NOT NULL,
    "tax_key" TEXT,
    "income_tax_note" TEXT,
    "management_line" TEXT,
    "statutory_line" TEXT,
    "balance_line" TEXT,
    "cash_flow_line" TEXT,
    "active_by_default" BOOLEAN NOT NULL,
    "chart_note" TEXT,
    "role" TEXT,
    CONSTRAINT "chart_template_pkey" PRIMARY KEY ("code")
);
CREATE TRIGGER t16a_change_line AFTER INSERT OR UPDATE OR DELETE ON "chart_template"
  FOR EACH ROW EXECUTE FUNCTION t16a_change_line('code');
CREATE TRIGGER t16a_change_truncate AFTER TRUNCATE ON "chart_template"
  FOR EACH STATEMENT EXECUTE FUNCTION t16a_change_line();

INSERT INTO "chart_template" ("code", "name", "formal_name", "account_type", "subtype", "normal_side",
  "posted_by_rules", "allow_manual_posting", "sub_ledger", "required_labels", "tax_key", "income_tax_note",
  "management_line", "statutory_line", "balance_line", "cash_flow_line", "active_by_default", "chart_note", "role") VALUES
  ('1010', 'Till 1, cash', 'Cash in till: Till 1', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-01, P-04, P-05, P-12, P-26, P-28, P-29, P-30, P-31, P-35, P-36, P-53, P-66, P-86, P-87, P-88', false, 'Till', ARRAY['till']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'One account for each till; add 1014 and up', NULL),
  ('1011', 'Till 2, cash', 'Cash in till: Till 2', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-01, P-04, P-05, P-12, P-26, P-28, P-29, P-30, P-31, P-35, P-36, P-53, P-66, P-86, P-87, P-88', false, 'Till', ARRAY['till']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, NULL, NULL),
  ('1012', 'Main bar till, cash', 'Cash in till: Main bar', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-01, P-04, P-05, P-12, P-26, P-28, P-29, P-30, P-31, P-35, P-36, P-53, P-66, P-86, P-87, P-88', false, 'Till', ARRAY['till']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'Only when "This bar takes money" is on (V3-62)', NULL),
  ('1013', 'Garden bar till, cash', 'Cash in till: Garden bar', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-01, P-04, P-05, P-12, P-26, P-28, P-29, P-30, P-31, P-35, P-36, P-53, P-66, P-86, P-87, P-88', false, 'Till', ARRAY['till']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, NULL, NULL),
  ('1020', 'Safe', 'Cash in safe', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-23, P-28, P-29, P-31, P-32, P-33, P-34, P-36, P-43, P-51, P-60, P-65, P-70, P-82, P-92', false, 'Safe', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'One for each branch''s safe', 'SAFE'),
  ('1030', 'Petty cash box', 'Petty cash imprest', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-34', false, 'Petty cash', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'Fixed amount; vouchers plus cash must equal it', 'PETTY_CASH'),
  ('1040', 'Cash on its way to the bank', 'Cash in transit', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-32', false, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'Zero once the slip is matched', NULL),
  ('1050', 'Foreign notes in the safe', 'Foreign currency cash', 'ASSET'::"AccountType", 'Cash', 'DEBIT'::"JournalLineDirection", 'P-36', false, NULL, ARRAY['currency']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'Holds the currency amount and its shilling value', NULL),
  ('1110', 'MTN MoMo wallet', 'Mobile money: MTN', 'ASSET'::"AccountType", 'Mobile money', 'DEBIT'::"JournalLineDirection", 'P-02, P-04, P-13, P-16, P-17, P-18, P-22, P-25, P-27, P-33, P-51, P-83, P-87', false, 'Wallet', ARRAY['wallet']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'One for each merchant code', NULL),
  ('1120', 'Airtel Money wallet', 'Mobile money: Airtel', 'ASSET'::"AccountType", 'Mobile money', 'DEBIT'::"JournalLineDirection", 'P-02, P-04, P-13, P-16, P-17, P-18, P-22, P-25, P-27, P-33, P-51, P-83, P-87', false, 'Wallet', ARRAY['wallet']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'One for each merchant code', NULL),
  ('1130', 'Mobile money not yet seen', 'Mobile money receipts unconfirmed', 'ASSET'::"AccountType", 'Clearing', 'DEBIT'::"JournalLineDirection", 'P-16', false, 'Payment', ARRAY['payment']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Every line is one bill; must be empty at month end', NULL),
  ('1140', 'Card machine, money on its way', 'Card acquirer clearing', 'ASSET'::"AccountType", 'Clearing', 'DEBIT'::"JournalLineDirection", 'P-03, P-14, P-19', false, 'Card batch', ARRAY['terminal']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'One for each acquirer', NULL),
  ('1145', 'Online payments on their way', 'Payment gateway clearing', 'ASSET'::"AccountType", 'Clearing', 'DEBIT'::"JournalLineDirection", 'P-27; P-27, P-19 pattern', false, 'Payment', ARRAY['provider']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', false, 'For tickets and links paid through an aggregator', NULL),
  ('1210', 'Bank, shillings', 'Bank current account UGX', 'ASSET'::"AccountType", 'Bank', 'DEBIT'::"JournalLineDirection", 'P-19, P-21, P-24, P-27, P-32, P-33, P-41, P-51, P-52, P-53, P-54, P-56, P-57, P-62, P-64, P-70, P-71, P-72, P-73, P-74, P-75, P-76, P-77, P-88, P-89', false, 'Bank account', ARRAY['bank account']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'One for each bank account', 'BANK'),
  ('1220', 'Bank, money set aside for tax', 'Bank tax reserve account UGX', 'ASSET'::"AccountType", 'Bank', 'DEBIT'::"JournalLineDirection", 'P-33 pattern (own transfer)', false, 'Bank account', ARRAY['bank account']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', false, 'Advised: move the VAT share here each week', NULL),
  ('1230', 'Bank, US dollars', 'Bank current account USD', 'ASSET'::"AccountType", 'Bank', 'DEBIT'::"JournalLineDirection", 'P-19, P-21, P-24, P-27, P-32, P-33, P-41, P-51, P-52, P-53, P-54, P-56, P-57, P-62, P-64, P-70, P-71, P-72, P-73, P-74, P-75, P-76, P-77, P-88, P-89', false, 'Bank account', ARRAY['bank account', 'currency']::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, NULL, NULL),
  ('1290', 'Money between our own accounts', 'Interaccount transfers', 'ASSET'::"AccountType", 'Clearing', 'DEBIT'::"JournalLineDirection", 'P-33 pattern (own transfer)', false, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Cash and cash equivalents', 'Cash', true, 'Zero every evening', NULL),
  ('1310', 'Customers who pay later', 'Trade receivables', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-15, P-17, P-22, P-23, P-83, P-88', false, 'Customer', ARRAY['customer']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Walk-outs stand here too, marked', 'AR_CONTROL'),
  ('1315', 'Tabs still open when the day closed', 'Unsettled bills at day close', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-83', false, 'Bill', ARRAY['bill']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Each line is one open bill; older than 2 days turns red', NULL),
  ('1320', 'Delivery apps owe us', 'Receivable from delivery platforms', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-20, P-21', false, 'App', ARRAY['app']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, NULL, NULL),
  ('1330', 'Event and company clients owe us', 'Trade receivables: events', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-24, P-93', false, 'Customer', ARRAY['customer', 'event']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, NULL, NULL),
  ('1390', 'Debts we doubt', 'Allowance for doubtful debts', 'ASSET'::"AccountType", 'Receivable, contra', 'CREDIT'::"JournalLineDirection", 'P-78', true, NULL, '{}'::text[], 'NONE', 'Allowance is not deductible; a real write-off is', NULL, NULL, 'Trade and other receivables', 'Non-cash item', true, NULL, NULL),
  ('1410', 'Staff advances and loans', 'Staff advances', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-63, P-65', false, 'Staff', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, NULL, NULL),
  ('1420', 'Staff owe us, agreed in writing', 'Staff recoverables', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-68', false, 'Staff', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', false, 'Off until a labour lawyer has ruled (GA 2.4)', NULL),
  ('1430', 'Cash out with the buyer', 'Market cash advances', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-43', false, 'Market run', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Closes when the run is counted in', NULL),
  ('1435', 'Paid out, not sorted yet', 'Suspense: payments', 'ASSET'::"AccountType", 'Suspense', 'DEBIT'::"JournalLineDirection", 'P-30', false, 'Pay-out', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Must be zero before the month is locked', NULL),
  ('1450', 'Owner owes the company', 'Directors'' current account, debit', 'ASSET'::"AccountType", 'Related party', 'DEBIT'::"JournalLineDirection", 'P-08, P-70', true, 'Owner', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Amounts due from directors', 'Financing: owner', true, 'Company only; a sole trader uses 3030', NULL),
  ('1460', 'Paid to suppliers in advance', 'Supplier prepayments', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-54', false, 'Supplier', ARRAY['supplier']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, NULL, NULL),
  ('1465', 'Suppliers owe us', 'Claims on suppliers', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-40, P-41', false, 'Supplier', ARRAY['supplier']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Goods sent back, short or overcharged, until the credit note comes', NULL),
  ('1470', 'Crates and bottles, deposits we paid', 'Returnable container deposits', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-42, P-47', false, 'Crates', ARRAY['supplier']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Agrees to the crate count by brewery', NULL),
  ('1480', 'Deposits paid to landlord and others', 'Security deposits paid', 'ASSET'::"AccountType", 'Receivable', 'DEBIT'::"JournalLineDirection", 'P-51 pattern, P-82', true, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, 'Over 12 months: shown as non-current', NULL),
  ('1490', 'Our other branch or company owes us', 'Intercompany receivable', 'ASSET'::"AccountType", 'Related party', 'DEBIT'::"JournalLineDirection", 'P-49', false, 'Company', ARRAY['company']::text[], 'NONE', NULL, NULL, NULL, 'Amounts due from related parties', 'Working capital: receivables', false, 'Only when the owner has two companies', NULL),
  ('1510', 'VAT on what we buy, to claim', 'Input VAT', 'ASSET'::"AccountType", 'Tax', 'DEBIT'::"JournalLineDirection", 'P-21, P-30, P-37, P-38, P-39, P-40, P-41, P-52, P-55, P-57, P-58, P-60, P-70, P-81, P-95, P-73', false, 'VAT', ARRAY['supplier']::text[], 'IN18', NULL, NULL, NULL, 'Net into VAT payable or refundable', 'Working capital: taxes', true, 'Each line needs a fiscal number and is under six months old', 'VAT_IN'),
  ('1515', 'VAT on what we buy, waiting for the fiscal number', 'Input VAT suspended', 'ASSET'::"AccountType", 'Tax', 'DEBIT'::"JournalLineDirection", 'P-38', false, 'VAT', ARRAY['supplier']::text[], 'IN18W', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: taxes', true, 'Turns to cost at six months', NULL),
  ('1520', 'Tax held from us by clients', 'Withholding tax recoverable', 'ASSET'::"AccountType", 'Tax', 'DEBIT'::"JournalLineDirection", 'P-24, P-89', false, 'Certificate', ARRAY['customer']::text[], 'NONE', NULL, NULL, NULL, 'Current tax asset', 'Tax paid', true, 'Needs the certificate number', NULL),
  ('1530', 'Income tax paid ahead', 'Provisional income tax paid', 'ASSET'::"AccountType", 'Tax', 'DEBIT'::"JournalLineDirection", 'P-75', true, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Current tax asset', 'Tax paid', true, NULL, NULL),
  ('1540', 'VAT to get back from URA', 'VAT refundable', 'ASSET'::"AccountType", 'Tax', 'DEBIT'::"JournalLineDirection", 'P-73', false, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: taxes', true, 'When the month''s return is in our favour', NULL),
  ('1610', 'Food stock', 'Inventory: food', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18 or EXEMPT', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, 'Meat, fish, dry, dairy, fresh', NULL),
  ('1620', 'Soft drinks and water stock', 'Inventory: soft drinks', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, 'Also coffee and tea', NULL),
  ('1621', 'Beer and cider stock', 'Inventory: beer and cider', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, 'Liquid only; the crate is 1470', NULL),
  ('1622', 'Spirits stock', 'Inventory: spirits', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, NULL, NULL),
  ('1623', 'Wine stock', 'Inventory: wine', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, NULL, NULL),
  ('1630', 'Shisha supplies stock', 'Inventory: shisha', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', false, 'No tobacco: the 2015 Act bans it (V3-54)', NULL),
  ('1640', 'Packaging stock', 'Inventory: packaging', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, 'Boxes, bags, cups', NULL),
  ('1650', 'Cleaning and other supplies stock', 'Inventory: consumables', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'IN18', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, NULL, NULL),
  ('1660', 'Batches made in the kitchen', 'Inventory: prepared items', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-45', false, 'Stock ledger', ARRAY['store']::text[], 'NONE', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, 'Sauces, stocks, dough', NULL),
  ('1670', 'Gas, charcoal and fuel in store', 'Inventory: fuel', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-06, P-07, P-08, P-10, P-11, P-37, P-38, P-39, P-40, P-41, P-43, P-44, P-45, P-46, P-47, P-48, P-49, P-50, P-84, P-85, P-93', false, 'Stock ledger', ARRAY['store']::text[], 'EXEMPT', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, NULL, NULL),
  ('1680', 'Stock on its way between branches', 'Inventory in transit', 'ASSET'::"AccountType", 'Stock', 'DEBIT'::"JournalLineDirection", 'P-49', false, 'Transfer', ARRAY['branch']::text[], 'NONE', NULL, NULL, NULL, 'Inventories', 'Working capital: stock', true, 'Zero when both branches have signed', NULL),
  ('1690', 'Stock we may not be able to use', 'Allowance for slow stock', 'ASSET'::"AccountType", 'Stock, contra', 'CREDIT'::"JournalLineDirection", 'P-78 pattern, P-79', true, NULL, '{}'::text[], 'NONE', 'Allowance is not deductible', NULL, NULL, 'Inventories', 'Non-cash item', true, NULL, NULL),
  ('1710', 'Rent paid ahead', 'Prepaid rent', 'ASSET'::"AccountType", 'Prepayment', 'DEBIT'::"JournalLineDirection", 'P-57', false, 'Spread', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, NULL, NULL),
  ('1720', 'Licences and insurance paid ahead', 'Prepaid licences and insurance', 'ASSET'::"AccountType", 'Prepayment', 'DEBIT'::"JournalLineDirection", 'P-59', false, 'Spread', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, NULL, NULL),
  ('1730', 'Other things paid ahead', 'Other prepayments', 'ASSET'::"AccountType", 'Prepayment', 'DEBIT'::"JournalLineDirection", 'P-57', false, 'Spread', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other receivables', 'Working capital: receivables', true, NULL, NULL),
  ('1810', 'Kitchen equipment', 'PPE: kitchen equipment', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60, P-62', false, 'Asset register', ARRAY['asset']::text[], 'IN18', 'Class 3, 20 % reducing balance', NULL, NULL, 'Property, plant and equipment', 'Investing', true, NULL, NULL),
  ('1820', 'Bar equipment', 'PPE: bar equipment', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60, P-62', false, 'Asset register', ARRAY['asset']::text[], 'IN18', 'Class 3, 20 %', NULL, NULL, 'Property, plant and equipment', 'Investing', true, NULL, NULL),
  ('1830', 'Furniture and fittings', 'PPE: furniture and fittings', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60, P-62', false, 'Asset register', ARRAY['asset']::text[], 'IN18', 'Class 3, 20 %', NULL, NULL, 'Property, plant and equipment', 'Investing', true, NULL, NULL),
  ('1840', 'Computers, tills and printers', 'PPE: computer equipment', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60, P-62', false, 'Asset register', ARRAY['asset']::text[], 'IN18', 'Class 1, 40 %', NULL, NULL, 'Property, plant and equipment', 'Investing', true, NULL, NULL),
  ('1850', 'Generator, power and cold rooms', 'PPE: power and refrigeration', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60, P-62', false, 'Asset register', ARRAY['asset']::text[], 'IN18', 'Class 3, 20 %', NULL, NULL, 'Property, plant and equipment', 'Investing', true, NULL, NULL),
  ('1860', 'Vehicles and motorcycles', 'PPE: motor vehicles', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60, P-62', false, 'Asset register', ARRAY['asset']::text[], 'IN18X', 'Class 3, 20 %; cost cap on cars', NULL, NULL, 'Property, plant and equipment', 'Investing', false, 'VAT on a passenger car is not claimable', NULL),
  ('1870', 'Work done on the rented building', 'Leasehold improvements', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60, P-62', false, 'Asset register', ARRAY['asset']::text[], 'IN18', 'Ask: 5 % building rule or class 3', NULL, NULL, 'Property, plant and equipment', 'Investing', true, NULL, NULL),
  ('1880', 'Glasses, plates and cutlery', 'Operating equipment', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-47, P-60', false, 'Count', ARRAY['store']::text[], 'IN18', 'Under UGX 1,000,000 an item: written off at once', NULL, NULL, 'Property, plant and equipment', 'Investing', true, 'Counted; breakage is taken off (6350)', NULL),
  ('1890', 'Software and other rights bought', 'Intangible assets', 'ASSET'::"AccountType", 'Intangible', 'DEBIT'::"JournalLineDirection", 'P-60', false, 'Asset register', ARRAY['asset']::text[], 'IN18', 'Over its useful life', NULL, NULL, 'Intangible assets', 'Investing', false, NULL, NULL),
  ('1895', 'Being built or installed', 'Assets under construction', 'ASSET'::"AccountType", 'Fixed asset', 'DEBIT'::"JournalLineDirection", 'P-60', false, 'Asset register', ARRAY['asset']::text[], 'IN18', NULL, NULL, NULL, 'Property, plant and equipment', 'Investing', false, NULL, NULL),
  ('1911', 'Kitchen equipment, used up so far', 'Accumulated depreciation: kitchen', 'ASSET'::"AccountType", 'Fixed asset, contra', 'CREDIT'::"JournalLineDirection", 'P-49, P-61, P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Property, plant and equipment', 'Non-cash item', true, NULL, NULL),
  ('1912', 'Bar equipment, used up so far', 'Accumulated depreciation: bar', 'ASSET'::"AccountType", 'Fixed asset, contra', 'CREDIT'::"JournalLineDirection", 'P-49, P-61, P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Property, plant and equipment', 'Non-cash item', true, NULL, NULL),
  ('1913', 'Furniture, used up so far', 'Accumulated depreciation: furniture', 'ASSET'::"AccountType", 'Fixed asset, contra', 'CREDIT'::"JournalLineDirection", 'P-49, P-61, P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Property, plant and equipment', 'Non-cash item', true, NULL, NULL),
  ('1914', 'Computers, used up so far', 'Accumulated depreciation: computers', 'ASSET'::"AccountType", 'Fixed asset, contra', 'CREDIT'::"JournalLineDirection", 'P-49, P-61, P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Property, plant and equipment', 'Non-cash item', true, NULL, NULL),
  ('1915', 'Generator and cooling, used up so far', 'Accumulated depreciation: power and refrigeration', 'ASSET'::"AccountType", 'Fixed asset, contra', 'CREDIT'::"JournalLineDirection", 'P-49, P-61, P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Property, plant and equipment', 'Non-cash item', true, NULL, NULL),
  ('1916', 'Vehicles, used up so far', 'Accumulated depreciation: vehicles', 'ASSET'::"AccountType", 'Fixed asset, contra', 'CREDIT'::"JournalLineDirection", 'P-49, P-61, P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Property, plant and equipment', 'Non-cash item', false, NULL, NULL),
  ('1917', 'Work on the building, used up so far', 'Accumulated depreciation: leasehold improvements', 'ASSET'::"AccountType", 'Fixed asset, contra', 'CREDIT'::"JournalLineDirection", 'P-49, P-61, P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Property, plant and equipment', 'Non-cash item', true, NULL, NULL),
  ('1919', 'Software and rights, used up so far', 'Accumulated amortisation', 'ASSET'::"AccountType", 'Intangible, contra', 'CREDIT'::"JournalLineDirection", 'P-61', false, 'Asset register', ARRAY['asset']::text[], 'NONE', NULL, NULL, NULL, 'Intangible assets', 'Non-cash item', false, NULL, NULL),
  ('2010', 'Suppliers we owe', 'Trade payables', 'LIABILITY'::"AccountType", 'Payable', 'CREDIT'::"JournalLineDirection", 'P-37, P-38, P-39, P-40, P-41, P-42, P-51, P-52, P-53, P-54, P-55, P-58, P-60, P-81, P-82, P-95', false, 'Supplier', ARRAY['supplier']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, 'AP_CONTROL'),
  ('2020', 'Goods in, bill not yet here', 'Goods received not invoiced', 'LIABILITY'::"AccountType", 'Payable', 'CREDIT'::"JournalLineDirection", 'P-37, P-38, P-39, P-40, P-85, P-93', false, 'Delivery', ARRAY['supplier']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2030', 'Bills we expect', 'Accrued expenses', 'LIABILITY'::"AccountType", 'Accrual', 'CREDIT'::"JournalLineDirection", 'P-58', true, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, 'Turned back on the 1st by itself', 'ACCRUED'),
  ('2110', 'VAT on our sales', 'Output VAT', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-06, P-07, P-08, P-12, P-13, P-14, P-15, P-16, P-20, P-22, P-23, P-24, P-25, P-26, P-27, P-36, P-49, P-62, P-83, P-86, P-93, P-73', false, 'VAT', '{}'::text[], 'OUT18', NULL, NULL, NULL, 'Net into VAT payable or refundable', 'Working capital: taxes', true, NULL, 'VAT_OUT'),
  ('2115', 'VAT on services from abroad', 'Reverse-charge VAT', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-56', false, 'VAT', ARRAY['supplier']::text[], 'RC18', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: taxes', true, 'Not claimable back (PwC)', NULL),
  ('2120', 'VAT to pay URA', 'VAT payable', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-73', false, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: taxes', true, 'Due on the 15th', NULL),
  ('2130', 'PAYE to pay URA', 'PAYE payable', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-63, P-66, P-67, P-74', false, 'Month', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, 'Due on the 15th', NULL),
  ('2140', 'NSSF to pay', 'NSSF payable', 'LIABILITY'::"AccountType", 'Statutory', 'CREDIT'::"JournalLineDirection", 'P-63, P-67, P-74', false, 'Month', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, '5 % and 10 % together; due on the 15th', NULL),
  ('2150', 'Local service tax to pay', 'LST payable', 'LIABILITY'::"AccountType", 'Statutory', 'CREDIT'::"JournalLineDirection", 'P-63, P-74', false, 'Month', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, 'July to October', NULL),
  ('2160', 'Tax we held from suppliers', 'WHT payable, 6 % goods, services, fees', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-52, P-74', false, 'Certificate', ARRAY['supplier']::text[], 'WHT6', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2161', 'Tax we held from performers', 'WHT payable, 6 % public entertainers', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-53, P-74', false, 'Certificate', ARRAY['performer']::text[], 'WHT6P', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, 'From 1 July 2026, no lowest amount', NULL),
  ('2162', 'Tax we held at 15 %', 'WHT payable, 15 % non-residents, interest, dividends', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-56, P-72', false, 'Certificate', ARRAY['payee']::text[], 'WHT15', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2170', 'Hotel tax collected from room guests', 'Local hotel tax payable', 'LIABILITY'::"AccountType", 'Statutory', 'CREDIT'::"JournalLineDirection", 'Day close, room bills', false, 'Month', '{}'::text[], 'NONE', 'Not our income, not our cost', NULL, NULL, 'Trade and other payables', 'Working capital: payables', false, 'Only with rooms', NULL),
  ('2180', 'Income tax to pay', 'Current tax payable', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-75', true, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Current tax liability', 'Tax paid', true, NULL, NULL),
  ('2185', 'Older tax URA asks for', 'Tax assessments payable', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-76', false, 'Letter', ARRAY['authority']::text[], 'NONE', NULL, NULL, NULL, 'Current tax liability', 'Tax paid', true, 'Only when agreed, never when the letter comes', NULL),
  ('2210', 'Deposits held for bookings', 'Contract liabilities: deposits', 'LIABILITY'::"AccountType", 'Customer money', 'CREDIT'::"JournalLineDirection", 'P-25', false, 'Booking', ARRAY['booking']::text[], 'OUT18', NULL, NULL, NULL, 'Contract liabilities', 'Working capital: payables', true, NULL, NULL),
  ('2220', 'Gift vouchers and money on account', 'Contract liabilities: vouchers', 'LIABILITY'::"AccountType", 'Customer money', 'CREDIT'::"JournalLineDirection", 'P-26', false, 'Voucher', ARRAY['voucher']::text[], 'NONE', NULL, NULL, NULL, 'Contract liabilities', 'Working capital: payables', true, NULL, NULL),
  ('2230', 'Returnable deposits from guests', 'Refundable deposits', 'LIABILITY'::"AccountType", 'Customer money', 'CREDIT'::"JournalLineDirection", 'P-25 pattern, without VAT', false, 'Deposit', ARRAY['guest']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', false, 'Shisha pipe, crate, hall key', NULL),
  ('2240', 'Ticket money for nights to come', 'Contract liabilities: tickets', 'LIABILITY'::"AccountType", 'Customer money', 'CREDIT'::"JournalLineDirection", 'P-27', false, 'Event', ARRAY['event']::text[], 'OUT18', NULL, NULL, NULL, 'Contract liabilities', 'Working capital: payables', true, NULL, NULL),
  ('2250', 'Money to give back to guests', 'Refunds payable', 'LIABILITY'::"AccountType", 'Customer money', 'CREDIT'::"JournalLineDirection", 'P-13', false, 'Refund', ARRAY['bill']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, 'A refund by mobile money, until its reference is typed (V3-63)', NULL),
  ('2310', 'Service charge held for staff', 'Service charge pool', 'LIABILITY'::"AccountType", 'Staff money', 'CREDIT'::"JournalLineDirection", 'P-01, P-67, P-86, P-94', false, 'Pool', ARRAY['month']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2320', 'Tips held for staff', 'Tips payable', 'LIABILITY'::"AccountType", 'Staff money', 'CREDIT'::"JournalLineDirection", 'P-01, P-16, P-35', false, 'Staff', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2330', 'Wages to pay', 'Net wages payable', 'LIABILITY'::"AccountType", 'Staff money', 'CREDIT'::"JournalLineDirection", 'P-63, P-64, P-67', false, 'Staff', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2340', 'Leave days we owe', 'Accrued leave pay', 'LIABILITY'::"AccountType", 'Staff money', 'CREDIT'::"JournalLineDirection", 'P-69', true, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2350', 'Severance we have promised', 'Termination benefits payable', 'LIABILITY'::"AccountType", 'Provision', 'CREDIT'::"JournalLineDirection", 'P-69', true, 'Staff', ARRAY['person']::text[], 'NONE', 'Deductible when paid: ask', NULL, NULL, 'Provisions', 'Working capital: payables', false, 'Only once a redundancy is decided', NULL),
  ('2360', 'Other money held from pay', 'Other payroll deductions payable', 'LIABILITY'::"AccountType", 'Staff money', 'CREDIT'::"JournalLineDirection", 'P-63', false, 'Staff', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', false, 'Union, SACCO, court order', NULL),
  ('2380', 'Staff paid for us, to give back', 'Staff claims payable', 'LIABILITY'::"AccountType", 'Staff money', 'CREDIT'::"JournalLineDirection", 'P-92', false, 'Staff', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, NULL, NULL),
  ('2410', 'Owner lent the company', 'Directors'' current account, credit', 'LIABILITY'::"AccountType", 'Related party', 'CREDIT'::"JournalLineDirection", 'P-70', true, 'Owner', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Amounts due to directors', 'Financing: owner', true, 'Company only; a sole trader uses 3020', NULL),
  ('2420', 'Bank overdraft', 'Bank overdraft', 'LIABILITY'::"AccountType", 'Borrowing', 'CREDIT'::"JournalLineDirection", 'P-32, P-51 when the bank is below nil', false, 'Bank account', ARRAY['bank account']::text[], 'NONE', NULL, NULL, NULL, 'Borrowings, current', 'Financing: loans', false, NULL, NULL),
  ('2430', 'Loans to repay within a year', 'Borrowings, current portion', 'LIABILITY'::"AccountType", 'Borrowing', 'CREDIT'::"JournalLineDirection", 'P-71', true, 'Loan', ARRAY['loan']::text[], 'NONE', NULL, NULL, NULL, 'Borrowings, current', 'Financing: loans', true, NULL, NULL),
  ('2440', 'Loan interest to pay', 'Accrued interest', 'LIABILITY'::"AccountType", 'Accrual', 'CREDIT'::"JournalLineDirection", 'P-71, month end', true, 'Loan', ARRAY['loan']::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Interest paid', true, NULL, NULL),
  ('2450', 'We owe our other branch or company', 'Intercompany payable', 'LIABILITY'::"AccountType", 'Related party', 'CREDIT'::"JournalLineDirection", 'P-49', false, 'Company', ARRAY['company']::text[], 'NONE', NULL, NULL, NULL, 'Amounts due to related parties', 'Working capital: payables', false, NULL, NULL),
  ('2510', 'Loans to repay later', 'Borrowings, non-current', 'LIABILITY'::"AccountType", 'Borrowing', 'CREDIT'::"JournalLineDirection", 'P-71', true, 'Loan', ARRAY['loan']::text[], 'NONE', NULL, NULL, NULL, 'Borrowings, non-current', 'Financing: loans', true, NULL, NULL),
  ('2540', 'Tax we will owe later', 'Deferred tax', 'LIABILITY'::"AccountType", 'Tax', 'CREDIT'::"JournalLineDirection", 'P-80, by hand', true, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Deferred tax', 'Non-cash item', false, 'Year end only', NULL),
  ('2910', 'Money we cannot place yet', 'Suspense: receipts', 'LIABILITY'::"AccountType", 'Suspense', 'CREDIT'::"JournalLineDirection", 'P-17', false, 'Payment', '{}'::text[], 'NONE', NULL, NULL, NULL, 'Trade and other payables', 'Working capital: payables', true, 'Must be zero before the month is locked', NULL),
  ('3010', 'Shares, or the owner''s first money', 'Share capital or owner''s capital', 'EQUITY'::"AccountType", 'Capital', 'CREDIT'::"JournalLineDirection", 'P-82', true, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Share capital', 'Financing: owner', true, NULL, NULL),
  ('3020', 'Owner puts money in', 'Capital introduced (sole trader)', 'EQUITY'::"AccountType", 'Owner', 'CREDIT'::"JournalLineDirection", 'P-70, sole trader', true, 'Owner', ARRAY['person']::text[], 'NONE', NULL, NULL, NULL, 'Owner''s capital', 'Financing: owner', false, 'Sole trader or partnership', NULL),
  ('3030', 'Owner takes money out', 'Drawings (sole trader)', 'EQUITY'::"AccountType", 'Owner', 'DEBIT'::"JournalLineDirection", 'P-70, P-08, sole trader', true, 'Owner', ARRAY['person']::text[], 'NONE', 'Never deductible', NULL, NULL, 'Owner''s capital', 'Financing: owner', false, 'Sole trader or partnership', NULL),
  ('3040', 'Dividends', 'Dividends declared', 'EQUITY'::"AccountType", 'Distribution', 'DEBIT'::"JournalLineDirection", 'P-72', true, NULL, '{}'::text[], 'NONE', 'Never deductible; 15 % held', NULL, NULL, 'Retained earnings', 'Financing: owner', true, 'Company', NULL),
  ('3110', 'Profit kept from earlier years', 'Retained earnings', 'EQUITY'::"AccountType", 'Reserves', 'CREDIT'::"JournalLineDirection", 'P-80, P-82', false, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Retained earnings', 'Opening balance', true, NULL, 'RETAINED'),
  ('3120', 'Profit this year before we started here', 'Year-to-date result at take-on', 'EQUITY'::"AccountType", 'Reserves', 'CREDIT'::"JournalLineDirection", 'P-82', false, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Retained earnings', 'Opening balance', true, 'Only when a venue starts in mid-year', NULL),
  ('3900', 'Opening balances, to be cleared', 'Opening balance equity', 'EQUITY'::"AccountType", 'Suspense', 'CREDIT'::"JournalLineDirection", 'P-82, P-85', false, NULL, '{}'::text[], 'NONE', NULL, NULL, NULL, 'Must be nil', 'Must be nil', true, 'Zero before the first month is locked', 'OPENING'),
  ('4010', 'Food sales', 'Revenue: food', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-12, P-15, P-16, P-22, P-26, P-36, P-83, P-86', false, NULL, ARRAY['section', 'order type']::text[], 'OUT18', NULL, 'Sales: food', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4020', 'Soft drinks and water sales', 'Revenue: soft drinks', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-12, P-15, P-16, P-22, P-26, P-36, P-83, P-86', false, NULL, ARRAY['section', 'order type']::text[], 'OUT18', NULL, 'Sales: drinks', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4030', 'Beer and cider sales', 'Revenue: beer and cider', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-12, P-15, P-16, P-22, P-26, P-36, P-83, P-86', false, NULL, ARRAY['section', 'order type']::text[], 'OUT18', NULL, 'Sales: drinks', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4040', 'Spirits and cocktail sales', 'Revenue: spirits and cocktails', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-12, P-15, P-16, P-22, P-26, P-36, P-83, P-86', false, NULL, ARRAY['section', 'order type']::text[], 'OUT18', NULL, 'Sales: drinks', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4050', 'Wine sales', 'Revenue: wine', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-12, P-15, P-16, P-22, P-26, P-36, P-83, P-86', false, NULL, ARRAY['section', 'order type']::text[], 'OUT18', NULL, 'Sales: drinks', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4060', 'Coffee and tea sales', 'Revenue: hot drinks', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-12, P-15, P-16, P-22, P-26, P-36, P-83, P-86', false, NULL, ARRAY['section', 'order type']::text[], 'OUT18', NULL, 'Sales: drinks', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4110', 'Shisha sales', 'Revenue: shisha, no tobacco', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01, P-02, P-03, P-04, P-05, P-12, P-15, P-16, P-22, P-26, P-36, P-83, P-86', false, NULL, ARRAY['section']::text[], 'OUT18', NULL, 'Sales: other', 'Revenue', NULL, 'Inside the profit', false, NULL, NULL),
  ('4120', 'Events and private hire', 'Revenue: events', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-24, P-25', false, NULL, ARRAY['event']::text[], 'OUT18', NULL, 'Sales: events', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4130', 'Tickets and gate', 'Revenue: tickets', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-27', false, NULL, ARRAY['event']::text[], 'OUT18', NULL, 'Sales: events', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4160', 'Stock sold to our other company', 'Revenue: intercompany stock', 'REVENUE'::"AccountType", 'Sales, related party', 'CREDIT'::"JournalLineDirection", 'P-49', false, 'Company', ARRAY['company']::text[], 'OUT18', NULL, 'Sales: other', 'Revenue', NULL, 'Inside the profit', false, 'Taken out in the group view', NULL),
  ('4210', 'Food sold through delivery apps', 'Revenue: delivery platforms, food', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-20', false, NULL, ARRAY['app']::text[], 'OUT18', NULL, 'Sales: delivery apps', 'Revenue', NULL, 'Inside the profit', true, 'At the price the guest paid, before commission', NULL),
  ('4220', 'Drinks sold through delivery apps', 'Revenue: delivery platforms, drinks', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-20', false, NULL, ARRAY['app']::text[], 'OUT18', NULL, 'Sales: delivery apps', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4230', 'Delivery fees we charge', 'Revenue: own delivery fees', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01 to P-05', false, NULL, ARRAY['section']::text[], 'OUT18', NULL, 'Sales: other', 'Revenue', NULL, 'Inside the profit', false, NULL, NULL),
  ('4310', 'Minimum-spend top-ups', 'Revenue: minimum spend', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-14', false, NULL, ARRAY['event']::text[], 'OUT18', NULL, 'Sales: events', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4320', 'Cover charge and corkage', 'Revenue: cover and corkage', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-01 to P-05, P-14', false, NULL, ARRAY['section']::text[], 'OUT18', NULL, 'Sales: other', 'Revenue', NULL, 'Inside the profit', false, NULL, NULL),
  ('4410', 'Service charge kept by the house', 'Revenue: service charge', 'REVENUE'::"AccountType", 'Sales', 'CREDIT'::"JournalLineDirection", 'P-94', false, NULL, ARRAY['section']::text[], 'OUT18', NULL, 'Service charge kept', 'Revenue', NULL, 'Inside the profit', true, 'Only the house''s share', NULL),
  ('4420', 'Deposits and vouchers kept', 'Forfeited deposits and breakage', 'REVENUE'::"AccountType", 'Other income', 'CREDIT'::"JournalLineDirection", 'P-25, P-26', false, NULL, '{}'::text[], 'OUT18', NULL, 'Other income', 'Other income', NULL, 'Inside the profit', true, NULL, NULL),
  ('4430', 'Sale of used oil, scrap and empties', 'Other income: scrap', 'REVENUE'::"AccountType", 'Other income', 'CREDIT'::"JournalLineDirection", 'By hand', true, NULL, '{}'::text[], 'OUT18', NULL, 'Other income', 'Other income', NULL, 'Inside the profit', true, NULL, NULL),
  ('4440', 'Money from drinks companies', 'Supplier rebates and brand support', 'REVENUE'::"AccountType", 'Other income', 'CREDIT'::"JournalLineDirection", 'P-93; By hand, or P-24 pattern', true, 'Supplier', ARRAY['supplier']::text[], 'OUT18', NULL, 'Other income', 'Other income', NULL, 'Inside the profit', true, 'A rebate on goods still in stock lowers the stock instead', NULL),
  ('4450', 'Interest received', 'Finance income', 'REVENUE'::"AccountType", 'Finance income', 'CREDIT'::"JournalLineDirection", 'P-89; Bank statement', true, NULL, '{}'::text[], 'EXEMPT', NULL, 'Interest received', 'Finance income', NULL, 'Interest received', true, NULL, NULL),
  ('4470', 'Profit on equipment sold', 'Gain on disposal', 'REVENUE'::"AccountType", 'Other income', 'CREDIT'::"JournalLineDirection", 'P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', 'Use the tax pool instead', 'Other income', 'Other income', NULL, 'Non-cash item', true, NULL, NULL),
  ('4480', 'Insurance money', 'Insurance recoveries', 'REVENUE'::"AccountType", 'Other income', 'CREDIT'::"JournalLineDirection", 'By hand', true, NULL, '{}'::text[], 'NONE', NULL, 'Other income', 'Other income', NULL, 'Inside the profit', false, NULL, NULL),
  ('4490', 'Rounding of cash', 'Rounding differences', 'REVENUE'::"AccountType", 'Other income', 'CREDIT'::"JournalLineDirection", 'P-86', false, NULL, '{}'::text[], 'NONE', NULL, 'Other income', 'Other income', NULL, 'Inside the profit', true, 'Debit when the guest pays less, credit when more', NULL),
  ('4810', 'Discounts given', 'Discounts allowed', 'REVENUE'::"AccountType", 'Sales, contra', 'DEBIT'::"JournalLineDirection", 'P-05, P-86', false, NULL, ARRAY['section', 'reason']::text[], 'OUT18', NULL, 'Less discounts', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('4820', 'Refunds after the day was closed', 'Sales returns', 'REVENUE'::"AccountType", 'Sales, contra', 'DEBIT'::"JournalLineDirection", 'P-13', false, NULL, ARRAY['section', 'reason']::text[], 'OUT18', NULL, 'Less refunds', 'Revenue', NULL, 'Inside the profit', true, NULL, NULL),
  ('5010', 'Food used', 'Cost of sales: food', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-10, P-30, P-44, P-45, P-84, P-85', false, 'Stock ledger', ARRAY['section']::text[], 'NONE', NULL, 'Cost of food', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5020', 'Soft drinks used', 'Cost of sales: soft and hot drinks', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-10, P-30, P-44, P-45, P-84, P-85', false, 'Stock ledger', ARRAY['section']::text[], 'NONE', NULL, 'Cost of drinks', 'Cost of sales', NULL, 'Inside the profit', true, 'Coffee and tea too', NULL),
  ('5030', 'Beer and cider used', 'Cost of sales: beer and cider', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-10, P-30, P-44, P-45, P-84, P-85', false, 'Stock ledger', ARRAY['section']::text[], 'NONE', NULL, 'Cost of drinks', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5040', 'Spirits used', 'Cost of sales: spirits', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-10, P-30, P-44, P-45, P-84, P-85', false, 'Stock ledger', ARRAY['section']::text[], 'NONE', NULL, 'Cost of drinks', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5050', 'Wine used', 'Cost of sales: wine', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-10, P-30, P-44, P-45, P-84, P-85', false, 'Stock ledger', ARRAY['section']::text[], 'NONE', NULL, 'Cost of drinks', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5110', 'Shisha supplies used', 'Cost of sales: shisha', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-10, P-30, P-44, P-45, P-84, P-85', false, 'Stock ledger', ARRAY['section']::text[], 'NONE', NULL, 'Other cost of sales', 'Cost of sales', NULL, 'Inside the profit', false, NULL, NULL),
  ('5120', 'Event costs bought in', 'Cost of sales: events', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-95; P-44, P-55', true, NULL, ARRAY['event']::text[], 'IN18', NULL, 'Other cost of sales', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5130', 'Packaging used', 'Cost of sales: packaging', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-44; P-44, P-50', false, 'Stock ledger', ARRAY['section']::text[], 'NONE', NULL, 'Other cost of sales', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5140', 'Cost of stock sold to our other company', 'Cost of sales: intercompany', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-49', false, 'Stock ledger', ARRAY['company']::text[], 'NONE', NULL, 'Other cost of sales', 'Cost of sales', NULL, 'Inside the profit', false, 'Taken out in the group view', NULL),
  ('5210', 'Dishes and drinks made again', 'Remakes', 'EXPENSE'::"AccountType", 'Cost of sales, loss', 'DEBIT'::"JournalLineDirection", 'P-11', false, 'Stock ledger', ARRAY['section', 'reason']::text[], 'NONE', NULL, 'Waste and losses', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5310', 'Food thrown away', 'Wastage: food', 'EXPENSE'::"AccountType", 'Cost of sales, loss', 'DEBIT'::"JournalLineDirection", 'P-10, P-46', false, 'Stock ledger', ARRAY['section', 'reason']::text[], 'NONE', 'Notice to URA before destroying goods: ask', 'Waste and losses', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5320', 'Drinks thrown away or broken', 'Wastage and breakage: drinks', 'EXPENSE'::"AccountType", 'Cost of sales, loss', 'DEBIT'::"JournalLineDirection", 'P-41, P-47', false, 'Stock ledger', ARRAY['section', 'reason']::text[], 'NONE', NULL, 'Waste and losses', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5410', 'Food count differences', 'Stock variance: food', 'EXPENSE'::"AccountType", 'Cost of sales, loss', 'DEBIT'::"JournalLineDirection", 'P-48, P-84, P-85', false, 'Stock ledger', ARRAY['store']::text[], 'NONE', NULL, 'Waste and losses', 'Cost of sales', NULL, 'Inside the profit', true, 'Debit when short, credit when over', NULL),
  ('5420', 'Drinks count differences', 'Stock variance: drinks', 'EXPENSE'::"AccountType", 'Cost of sales, loss', 'DEBIT'::"JournalLineDirection", 'P-48, P-49', false, 'Stock ledger', ARRAY['store']::text[], 'NONE', NULL, 'Waste and losses', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5520', 'Crates and bottles lost', 'Container losses', 'EXPENSE'::"AccountType", 'Cost of sales, loss', 'DEBIT'::"JournalLineDirection", 'P-42, P-47', false, 'Crates', ARRAY['supplier']::text[], 'NONE', NULL, 'Waste and losses', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5610', 'Price changes after the goods were used', 'Purchase price variance', 'EXPENSE'::"AccountType", 'Cost of sales', 'DEBIT'::"JournalLineDirection", 'P-40', false, 'Supplier', ARRAY['supplier']::text[], 'NONE', NULL, 'Other cost of sales', 'Cost of sales', NULL, 'Inside the profit', true, NULL, NULL),
  ('5690', 'Slow stock written down', 'Inventory write-down', 'EXPENSE'::"AccountType", 'Cost of sales, loss', 'DEBIT'::"JournalLineDirection", 'By hand, month end', true, NULL, '{}'::text[], 'NONE', 'Not deductible until thrown away', 'Waste and losses', 'Cost of sales', NULL, 'Non-cash item', true, NULL, NULL),
  ('6010', 'Wages, kitchen', 'Salaries: kitchen', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63', false, 'Payroll', ARRAY['section']::text[], 'NONE', NULL, 'Staff: wages', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6020', 'Wages, bar', 'Salaries: bar', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63', false, 'Payroll', ARRAY['section']::text[], 'NONE', NULL, 'Staff: wages', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6030', 'Wages, floor', 'Salaries: service', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63', false, 'Payroll', ARRAY['section']::text[], 'NONE', NULL, 'Staff: wages', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6040', 'Wages, management and office', 'Salaries: administration', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63', false, 'Payroll', ARRAY['section']::text[], 'NONE', NULL, 'Staff: wages', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6050', 'Wages, store and buying', 'Salaries: store and buying', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63', false, 'Payroll', ARRAY['section']::text[], 'NONE', NULL, 'Staff: wages', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6060', 'Wages, cleaning and own guards', 'Salaries: support', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63', false, 'Payroll', ARRAY['section']::text[], 'NONE', NULL, 'Staff: wages', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6110', 'Casuals', 'Casual labour', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-66', false, 'Payroll', ARRAY['section', 'person']::text[], 'NONE', NULL, 'Staff: casuals', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6120', 'Overtime and bonuses', 'Overtime and bonuses', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63', false, 'Payroll', ARRAY['section']::text[], 'NONE', NULL, 'Staff: wages', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6130', 'NSSF, our 10 %', 'Employer NSSF', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-63, P-67', false, 'Payroll', ARRAY['section']::text[], 'NONE', 'PwC lists NSSF as not deductible: ask', 'Staff: NSSF', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6140', 'Staff meals', 'Staff meals', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-07', false, 'Stock ledger', ARRAY['section']::text[], 'OUT18SM', 'Only if on equal terms to all staff', 'Staff: meals and other', 'Administrative and operating expenses', NULL, 'Inside the profit', true, 'VAT is due on the plate since 1 July 2024', NULL),
  ('6150', 'Staff transport', 'Staff transport', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-30, P-34, P-55', true, NULL, ARRAY['section']::text[], 'NONE', NULL, 'Staff: meals and other', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6160', 'Uniforms', 'Uniforms', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Staff: meals and other', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6170', 'Medical, training, staff insurance', 'Staff welfare', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, ARRAY['section']::text[], 'NONE', NULL, 'Staff: meals and other', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6190', 'Leave and severance', 'Leave and termination costs', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-69', true, NULL, '{}'::text[], 'NONE', NULL, 'Staff: meals and other', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6195', 'Service charge paid to staff', 'Service charge distribution', 'EXPENSE'::"AccountType", 'Staff', 'DEBIT'::"JournalLineDirection", 'P-67, only if shown gross', true, 'Pool', '{}'::text[], 'NONE', NULL, 'Staff: meals and other', 'Administrative and operating expenses', NULL, 'Inside the profit', false, 'Only if the auditor wants it shown gross', NULL),
  ('6310', 'Cooking gas', 'LPG', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-50', false, NULL, ARRAY['section']::text[], 'EXEMPT', NULL, 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6320', 'Charcoal and firewood', 'Charcoal and firewood', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-30, P-43, P-50', false, NULL, ARRAY['section']::text[], 'NONE', 'Often no receipt', 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6325', 'Kitchen and bar supplies used', 'Kitchen and bar consumables', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-50, P-55', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, 'Salt, oil, napkins: used up, never counted as stock (L1 prompt, 30 Dec 2026)', NULL),
  ('6330', 'Cleaning materials', 'Cleaning materials', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-34, P-38, P-50', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6340', 'Laundry and linen', 'Laundry', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6350', 'Glasses and plates broken', 'Operating equipment losses', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-47', false, 'Count', ARRAY['section']::text[], 'NONE', NULL, 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Non-cash item', true, NULL, NULL),
  ('6360', 'Till rolls, menus and printing', 'Printing and stationery, service', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-50, P-55', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6370', 'Small equipment', 'Minor equipment under UGX 1,000,000', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-60, P-92', true, NULL, ARRAY['section']::text[], 'IN18', 'Deductible at once under UGX 1,000,000', 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6380', 'Garbage and pest control', 'Waste and pest control', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6390', 'Transport and boda', 'Transport', 'EXPENSE'::"AccountType", 'Running costs', 'DEBIT'::"JournalLineDirection", 'P-30, P-34', true, NULL, ARRAY['section']::text[], 'NONE', 'Often no receipt', 'Kitchen fuel and supplies', 'Administrative and operating expenses', NULL, 'Inside the profit', true, 'Carrying goods in belongs to the goods, not here', NULL),
  ('6410', 'Power', 'Electricity', 'EXPENSE'::"AccountType", 'Utilities', 'DEBIT'::"JournalLineDirection", 'P-58', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Power, water, internet', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6420', 'Generator fuel', 'Generator fuel', 'EXPENSE'::"AccountType", 'Utilities', 'DEBIT'::"JournalLineDirection", 'P-30, P-34, P-50', true, NULL, ARRAY['section']::text[], 'EXEMPT', NULL, 'Power, water, internet', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6430', 'Water', 'Water', 'EXPENSE'::"AccountType", 'Utilities', 'DEBIT'::"JournalLineDirection", 'P-55, P-58', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Power, water, internet', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6440', 'Internet and phones', 'Internet and telephone', 'EXPENSE'::"AccountType", 'Utilities', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, ARRAY['section']::text[], 'IN18', 'Only 10 % of VAT on phones (2005 text)', 'Power, water, internet', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6510', 'DJs, bands and MCs', 'Performers', 'EXPENSE'::"AccountType", 'Entertainment', 'DEBIT'::"JournalLineDirection", 'P-53', true, NULL, ARRAY['event']::text[], 'WHT6P', NULL, 'Music and entertainment', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6520', 'Music licence', 'Music copyright licence', 'EXPENSE'::"AccountType", 'Entertainment', 'DEBIT'::"JournalLineDirection", 'P-59', true, NULL, '{}'::text[], 'IN18', NULL, 'Music and entertainment', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6530', 'TV and match subscriptions', 'TV subscriptions', 'EXPENSE'::"AccountType", 'Entertainment', 'DEBIT'::"JournalLineDirection", 'P-55, P-59', true, NULL, '{}'::text[], 'IN18', NULL, 'Music and entertainment', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6540', 'Sound, lights and screens hired', 'Event equipment hire', 'EXPENSE'::"AccountType", 'Entertainment', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, ARRAY['event']::text[], 'IN18', NULL, 'Music and entertainment', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6610', 'On the house, guests', 'Complimentary food and drink', 'EXPENSE'::"AccountType", 'Marketing', 'DEBIT'::"JournalLineDirection", 'P-06', false, 'Stock ledger', ARRAY['section', 'reason']::text[], 'OUT18FREE', 'Likely not deductible (s.23): list it', 'Marketing', 'Distribution and selling costs', NULL, 'Inside the profit', true, NULL, NULL),
  ('6620', 'Advertising and online ads', 'Advertising', 'EXPENSE'::"AccountType", 'Marketing', 'DEBIT'::"JournalLineDirection", 'P-56', true, NULL, '{}'::text[], 'IN18', 'Foreign ads carry reverse VAT', 'Marketing', 'Distribution and selling costs', NULL, 'Inside the profit', true, NULL, NULL),
  ('6630', 'Promotions and gifts', 'Promotions', 'EXPENSE'::"AccountType", 'Marketing', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, '{}'::text[], 'IN18', NULL, 'Marketing', 'Distribution and selling costs', NULL, 'Inside the profit', true, NULL, NULL),
  ('6710', 'Mobile-money fees', 'Mobile money charges', 'EXPENSE'::"AccountType", 'Cost of being paid', 'DEBIT'::"JournalLineDirection", 'P-18, P-27, P-33, P-51', false, 'Wallet', ARRAY['wallet']::text[], 'EXEMPT', NULL, 'Payment and app fees', 'Distribution and selling costs', NULL, 'Inside the profit', true, NULL, NULL),
  ('6720', 'Card machine fees', 'Card acquirer charges', 'EXPENSE'::"AccountType", 'Cost of being paid', 'DEBIT'::"JournalLineDirection", 'P-19', false, 'Card batch', ARRAY['terminal']::text[], 'EXEMPT', NULL, 'Payment and app fees', 'Distribution and selling costs', NULL, 'Inside the profit', true, NULL, NULL),
  ('6730', 'Delivery app commission', 'Platform commission', 'EXPENSE'::"AccountType", 'Cost of being paid', 'DEBIT'::"JournalLineDirection", 'P-21', false, 'App', ARRAY['app']::text[], 'IN18', NULL, 'Payment and app fees', 'Distribution and selling costs', NULL, 'Inside the profit', true, NULL, NULL),
  ('6740', 'Tax on taking cash out of a wallet', 'Excise 0.5 % on withdrawals', 'EXPENSE'::"AccountType", 'Cost of being paid', 'DEBIT'::"JournalLineDirection", 'P-33', false, 'Wallet', ARRAY['wallet']::text[], 'NONE', NULL, 'Payment and app fees', 'Distribution and selling costs', NULL, 'Inside the profit', true, NULL, NULL),
  ('6810', 'Repairs, equipment', 'Repairs: equipment', 'EXPENSE'::"AccountType", 'Repairs', 'DEBIT'::"JournalLineDirection", 'P-81', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Repairs', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6820', 'Repairs, building', 'Repairs: building', 'EXPENSE'::"AccountType", 'Repairs', 'DEBIT'::"JournalLineDirection", 'P-30, P-70, P-90', true, NULL, ARRAY['section']::text[], 'IN18', NULL, 'Repairs', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6830', 'Generator service', 'Repairs: generator', 'EXPENSE'::"AccountType", 'Repairs', 'DEBIT'::"JournalLineDirection", 'P-90; P-55', true, NULL, '{}'::text[], 'IN18', NULL, 'Repairs', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6910', 'Trading licence and permits', 'Licences and permits', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-59', true, NULL, '{}'::text[], 'NONE', NULL, 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6930', 'Security company', 'Security services', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-55', true, NULL, '{}'::text[], 'IN18', NULL, 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6940', 'Accountant and auditor', 'Accounting and audit fees', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-52', true, NULL, '{}'::text[], 'IN18+WHT6', NULL, 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, 'Every payer holds 6 % on fees', NULL),
  ('6950', 'Lawyer and advisers', 'Legal and professional fees', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-52', true, NULL, '{}'::text[], 'IN18+WHT6', NULL, 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6960', 'Software and subscriptions', 'Software', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-56', true, NULL, '{}'::text[], 'IN18', 'From abroad: 15 % held and reverse VAT', 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6970', 'Office stationery', 'Stationery', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-34', true, NULL, '{}'::text[], 'IN18', NULL, 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6980', 'Bank charges', 'Bank charges', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-51, P-89', true, 'Bank account', ARRAY['bank account']::text[], 'EXEMPT', NULL, 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6985', 'Debts not paid', 'Bad and doubtful debts', 'EXPENSE'::"AccountType", 'Losses', 'DEBIT'::"JournalLineDirection", 'P-23, P-78', false, 'Customer', ARRAY['customer']::text[], 'NONE', 'Only after every reasonable step', 'Money lost', 'Administrative and operating expenses', NULL, 'Non-cash item', true, NULL, NULL),
  ('6986', 'Guests who left without paying', 'Walk-outs', 'EXPENSE'::"AccountType", 'Losses', 'DEBIT'::"JournalLineDirection", 'P-15', false, 'Customer', '{}'::text[], 'NONE', 'Ask', 'Money lost', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6990', 'Cash over and short', 'Cash over and short', 'EXPENSE'::"AccountType", 'Losses', 'DEBIT'::"JournalLineDirection", 'P-29, P-32, P-43, P-68, P-88', false, 'Till', ARRAY['person']::text[], 'NONE', NULL, 'Money lost', 'Administrative and operating expenses', NULL, 'Inside the profit', true, 'Debit when short, credit when over', NULL),
  ('6991', 'Money or goods stolen', 'Theft losses', 'EXPENSE'::"AccountType", 'Losses', 'DEBIT'::"JournalLineDirection", 'By hand, two names', true, NULL, '{}'::text[], 'NONE', 'Police report', 'Money lost', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6992', 'Mobile money that never came', 'Unreceived mobile money', 'EXPENSE'::"AccountType", 'Losses', 'DEBIT'::"JournalLineDirection", 'P-16', false, 'Payment', ARRAY['person']::text[], 'NONE', 'Ask', 'Money lost', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6995', 'Gifts to charity', 'Donations', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'By hand', true, NULL, '{}'::text[], 'NONE', 'Up to 5 % of taxable income, approved bodies', 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('6998', 'Other costs', 'Sundry expenses', 'EXPENSE'::"AccountType", 'Office', 'DEBIT'::"JournalLineDirection", 'P-30, P-34', true, NULL, '{}'::text[], 'NONE', NULL, 'Office and licences', 'Administrative and operating expenses', NULL, 'Inside the profit', true, 'Warned above UGX 200,000 a month', NULL),
  ('7010', 'Rent', 'Rent', 'EXPENSE'::"AccountType", 'Building', 'DEBIT'::"JournalLineDirection", 'P-57, P-91', true, 'Spread', ARRAY['section']::text[], 'IN18', NULL, 'Rent and building', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('7020', 'Property and ground rates', 'Rates', 'EXPENSE'::"AccountType", 'Building', 'DEBIT'::"JournalLineDirection", 'P-59', true, 'Spread', '{}'::text[], 'NONE', NULL, 'Rent and building', 'Administrative and operating expenses', NULL, 'Inside the profit', false, NULL, NULL),
  ('7030', 'Insurance', 'Insurance', 'EXPENSE'::"AccountType", 'Building', 'DEBIT'::"JournalLineDirection", 'P-59', true, 'Spread', '{}'::text[], 'IN18', NULL, 'Rent and building', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('7510', 'Equipment used up this month', 'Depreciation and amortisation', 'EXPENSE'::"AccountType", 'Depreciation', 'DEBIT'::"JournalLineDirection", 'P-61', false, 'Asset register', ARRAY['asset']::text[], 'NONE', 'Added back; tax classes instead', 'Depreciation', 'Administrative and operating expenses', NULL, 'Non-cash item', true, NULL, NULL),
  ('7520', 'Loss on equipment sold', 'Loss on disposal', 'EXPENSE'::"AccountType", 'Depreciation', 'DEBIT'::"JournalLineDirection", 'P-62', false, 'Asset register', ARRAY['asset']::text[], 'NONE', 'Added back', 'Depreciation', 'Administrative and operating expenses', NULL, 'Non-cash item', true, NULL, NULL),
  ('8010', 'Loan interest', 'Interest expense', 'EXPENSE'::"AccountType", 'Finance', 'DEBIT'::"JournalLineDirection", 'P-71', true, 'Loan', ARRAY['loan']::text[], 'EXEMPT', NULL, 'Interest and loan fees', 'Finance costs', NULL, 'Interest paid', true, NULL, NULL),
  ('8020', 'Loan and overdraft fees', 'Other finance costs', 'EXPENSE'::"AccountType", 'Finance', 'DEBIT'::"JournalLineDirection", 'P-71', true, 'Loan', ARRAY['loan']::text[], 'EXEMPT', NULL, 'Interest and loan fees', 'Finance costs', NULL, 'Interest paid', true, NULL, NULL),
  ('8030', 'Exchange differences', 'Foreign exchange gains and losses', 'EXPENSE'::"AccountType", 'Finance', 'DEBIT'::"JournalLineDirection", 'P-36, P-77', false, NULL, ARRAY['currency']::text[], 'NONE', 'A loss counts only if URA is told in writing (s.46)', 'Exchange differences', 'Administrative and operating expenses', NULL, 'Non-cash item when unrealised', true, 'Debit for a loss, credit for a gain', NULL),
  ('8110', 'Penalties and fines', 'Fines and penalties', 'EXPENSE'::"AccountType", 'Not deductible', 'DEBIT'::"JournalLineDirection", 'P-76', true, NULL, ARRAY['authority']::text[], 'NONE', 'Never deductible', 'Penalties', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('8120', 'Tax of earlier years, not income tax', 'Prior-period VAT, PAYE and duties', 'EXPENSE'::"AccountType", 'Not deductible', 'DEBIT'::"JournalLineDirection", 'P-76', false, NULL, ARRAY['authority']::text[], 'NONE', 'Never deductible: ask', 'Penalties', 'Administrative and operating expenses', NULL, 'Inside the profit', true, NULL, NULL),
  ('9010', 'Income tax', 'Current income tax', 'EXPENSE'::"AccountType", 'Tax', 'DEBIT'::"JournalLineDirection", 'P-76, P-75', true, NULL, '{}'::text[], 'NONE', 'Never deductible', 'Income tax', 'Tax expense', NULL, 'Tax paid', true, NULL, NULL),
  ('9020', 'Tax for later years', 'Deferred tax expense', 'EXPENSE'::"AccountType", 'Tax', 'DEBIT'::"JournalLineDirection", 'P-80, by hand', true, NULL, '{}'::text[], 'NONE', 'Never deductible', 'Income tax', 'Tax expense', NULL, 'Non-cash item', false, NULL, NULL);

-- ── The chart of one company: copied from the template, its tax group linked, old accounts mapped ──
-- Idempotent: an account the company already has (by code) is left as it is.
CREATE OR REPLACE FUNCTION l1_chart_for_company(p_le TEXT) RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  n INTEGER;
  v_org TEXT;
BEGIN
  SELECT org_id INTO v_org FROM legal_entities WHERE id = p_le;
  IF v_org IS NULL THEN
    RAISE EXCEPTION 'l1_chart_for_company: no company %', p_le;
  END IF;
  INSERT INTO accounts (id, org_id, code, name, account_type, status, system_managed, allow_manual_posting,
                        legal_entity_id, formal_name, subtype, normal_side, posted_by_rules, sub_ledger,
                        required_labels, tax_key, currency_code, management_line, statutory_line, balance_line,
                        cash_flow_line, income_tax_note, chart_note, role, created_at, updated_at)
  SELECT 'ac' || substr(md5(le.id || t.code), 1, 23), le.org_id, t.code, t.name, t.account_type,
         (CASE WHEN t.active_by_default THEN 'ACTIVE' ELSE 'INACTIVE' END)::"AccountStatus",
         NOT t.allow_manual_posting, t.allow_manual_posting, le.id, t.formal_name, t.subtype, t.normal_side,
         t.posted_by_rules, t.sub_ledger, t.required_labels, t.tax_key, le.home_currency, t.management_line,
         t.statutory_line, t.balance_line, t.cash_flow_line, t.income_tax_note, t.chart_note, t.role,
         CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
    FROM chart_template t CROSS JOIN legal_entities le
   WHERE le.id = p_le
  ON CONFLICT (legal_entity_id, code) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM l1_link_tax_codes(p_le);
  -- The old accounts of the organisation (made before L1, no company) are mapped to the chart
  -- account of the same meaning and rested. Their lines stay where they are; the trial balance
  -- reads them under the account they are mapped to. Matched by code and name, so an account
  -- somebody made with the same code but another meaning is left alone.
  UPDATE accounts o SET merged_into_id = c.id, archived_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
    FROM (VALUES ('1000', 'Cash on Hand', '1020'),
                 ('1010', 'Bank Account', '1210'),
                 ('1200', 'Inventory', '1610'),
                 ('1300', 'Accounts Receivable', '1310'),
                 ('2000', 'Accounts Payable', '2010'),
                 ('2100', 'Deposit Liability', '2210'),
                 ('2200', 'Output Tax Payable', '2110'),
                 ('2300', 'Payroll Payable', '2330'),
                 ('3000', 'Owner Equity', '3010'),
                 ('4000', 'Sales Revenue', '4010'),
                 ('5000', 'Cost of Goods Sold', '5010'),
                 ('5100', 'Discounts Given', '4810'),
                 ('5200', 'Input Tax Recoverable', '1510')) AS m(old_code, old_name, new_code)
    JOIN accounts c ON c.legal_entity_id = p_le AND c.code = m.new_code
   WHERE o.org_id = v_org AND o.legal_entity_id IS NULL AND o.merged_into_id IS NULL
     AND o.code = m.old_code AND o.name = m.old_name;
  RETURN n;
END $$;

-- The chart's tax keys that a company's tax groups answer today (T16A made the three sale groups).
CREATE OR REPLACE FUNCTION l1_link_tax_codes(p_le TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
  UPDATE accounts a SET default_tax_code_id = tc.id, updated_at = CURRENT_TIMESTAMP
    FROM tax_codes tc
   WHERE a.legal_entity_id = p_le AND tc.legal_entity_id = p_le AND a.default_tax_code_id IS NULL
     AND ((a.tax_key = 'OUT18' AND tc.code = 'OUT-STD') OR (a.tax_key = 'EXEMPT' AND tc.code = 'OUT-EXEMPT'
          AND a.account_type = 'REVENUE'));
END $$;

CREATE OR REPLACE FUNCTION l1_company_gets_chart() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM l1_chart_for_company(NEW.id);
  RETURN NULL;
END $$;
CREATE TRIGGER legal_entities_get_the_chart AFTER INSERT ON "legal_entities"
  FOR EACH ROW EXECUTE FUNCTION l1_company_gets_chart();

CREATE OR REPLACE FUNCTION l1_tax_code_links_accounts() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM l1_link_tax_codes(NEW.legal_entity_id);
  RETURN NULL;
END $$;
CREATE TRIGGER tax_codes_link_accounts AFTER INSERT ON "tax_codes"
  FOR EACH ROW EXECUTE FUNCTION l1_tax_code_links_accounts();

-- ── An account in use is renamed or rested, never deleted; its type is frozen once it has a line ──
CREATE OR REPLACE FUNCTION l1_account_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF EXISTS (SELECT 1 FROM journal_lines l WHERE l.account_id = OLD.id) THEN
      RAISE EXCEPTION 'L1: account % is in use; an account in use is never deleted, put it away', OLD.code
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.account_type IS DISTINCT FROM OLD.account_type
     AND EXISTS (SELECT 1 FROM journal_lines l WHERE l.account_id = OLD.id) THEN
    RAISE EXCEPTION 'L1: account % has lines; its type cannot change', OLD.code USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.code IS DISTINCT FROM OLD.code
     AND EXISTS (SELECT 1 FROM journal_lines l WHERE l.account_id = OLD.id) THEN
    RAISE EXCEPTION 'L1: account % has lines; its number cannot change', OLD.code USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.legal_entity_id IS NOT NULL AND NEW.legal_entity_id IS DISTINCT FROM OLD.legal_entity_id THEN
    RAISE EXCEPTION 'L1: account % belongs to its company', OLD.code USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER accounts_l1_guard BEFORE UPDATE OR DELETE ON "accounts"
  FOR EACH ROW EXECUTE FUNCTION l1_account_guard();

-- ── Every company there is now gets its chart ──
SELECT l1_chart_for_company(id) FROM legal_entities ORDER BY id;

-- ── Every organisation made since T16A without its company gets one, by T16A's own rule ──
-- (the seed's organisation is one: `ensureCompany` makes a company at its first bill). Same ids,
-- same three sale groups and rates, VAT from its first trading day when its settings carry a
-- percent, its branches linked. The insert fires the chart trigger above, which also maps and
-- rests its old accounts.
CREATE TEMP TABLE l1_org_day AS
SELECT o.id AS org_id,
       to_char(o.created_at + interval '3 hours'
               - make_interval(hours => COALESCE(s.business_day_ends_hour, 5)), 'YYYY-MM-DD')::date AS first_day,
       COALESCE(s.vat_percent, 18.00) AS vat_percent
FROM "organizations" o
LEFT JOIN "org_settings" s ON s.org_id = o.id
WHERE NOT EXISTS (SELECT 1 FROM "legal_entities" le WHERE le.org_id = o.id);

INSERT INTO "legal_entities" ("id", "org_id", "legal_name", "trading_name", "tin", "home_currency", "updated_at")
SELECT 'le' || substr(md5(o.id), 1, 23), o.id, COALESCE(o.legal_name, o.name), o.name, o.tax_id,
       COALESCE((SELECT s.currency FROM "org_settings" s WHERE s.org_id = o.id), 'UGX'), CURRENT_TIMESTAMP
FROM "organizations" o JOIN l1_org_day d ON d.org_id = o.id;

UPDATE "branches" b SET "legal_entity_id" = 'le' || substr(md5(b.organization_id), 1, 23)
  FROM l1_org_day d WHERE d.org_id = b.organization_id AND b.legal_entity_id IS NULL;

INSERT INTO "tax_registrations" ("id", "org_id", "legal_entity_id", "kind", "number", "starts_on", "maker_id")
SELECT 'tr' || substr(md5(d.org_id || 'VAT'), 1, 23), d.org_id, 'le' || substr(md5(d.org_id), 1, 23),
       'VAT', o.tax_id, d.first_day, 'migration:l1'
FROM l1_org_day d JOIN "organizations" o ON o.id = d.org_id
WHERE d.vat_percent > 0
ON CONFLICT DO NOTHING;

INSERT INTO "tax_codes" ("id", "org_id", "legal_entity_id", "code", "name", "use", "treatment", "active_from")
SELECT 'tc' || substr(md5(d.org_id || c.code), 1, 23), d.org_id, 'le' || substr(md5(d.org_id), 1, 23),
       c.code, c.name, 'SALE', c.treatment::"TaxTreatment", d.first_day
FROM l1_org_day d
CROSS JOIN (VALUES ('OUT-STD', 'VAT standard', 'STANDARD'),
                   ('OUT-ZERO', 'VAT zero-rated', 'ZERO'),
                   ('OUT-EXEMPT', 'VAT exempt', 'EXEMPT')) AS c(code, name, treatment)
ON CONFLICT DO NOTHING;

INSERT INTO "tax_rates" ("id", "tax_code_id", "percent", "starts_on", "source", "maker_id")
SELECT 'rt' || substr(md5(tc.id), 1, 23), tc.id,
       CASE WHEN tc.treatment = 'STANDARD' THEN d.vat_percent ELSE 0 END,
       d.first_day, 'org_settings.vat_percent at L1', 'migration:l1'
FROM "tax_codes" tc JOIN l1_org_day d ON d.org_id = tc.org_id
ON CONFLICT DO NOTHING;

DROP TABLE l1_org_day;
