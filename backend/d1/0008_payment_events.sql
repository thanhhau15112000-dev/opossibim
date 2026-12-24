-- Payment trace: each step of paying an invoice is appended here in the same write as the step itself.
-- Rows are never edited or removed, so the history can be checked during reconciliation.
CREATE TABLE payment_events (
 id TEXT PRIMARY KEY NOT NULL,
 invoice_id TEXT REFERENCES invoices(id),
 transaction_id TEXT REFERENCES bank_transactions(id),
 actor_id TEXT REFERENCES users(id),
 type TEXT NOT NULL CHECK(type IN (
  'ISSUED','QR_OPENED','QR_CLOSED','TRANSFER_CLAIMED',
  'BANK_RECEIVED','BANK_MATCHED','BANK_REVIEW','MANUAL_MATCHED','REVIEW_CLOSED','CASH_RECORDED')),
 note TEXT,
 created_at TEXT NOT NULL,
 CHECK(invoice_id IS NOT NULL OR transaction_id IS NOT NULL)
);
CREATE INDEX payment_events_invoice ON payment_events(invoice_id, created_at);
CREATE INDEX payment_events_transaction ON payment_events(transaction_id, created_at);
CREATE TRIGGER payment_events_no_update BEFORE UPDATE ON payment_events BEGIN SELECT RAISE(ABORT,'APPEND_ONLY'); END;
CREATE TRIGGER payment_events_no_delete BEFORE DELETE ON payment_events BEGIN SELECT RAISE(ABORT,'APPEND_ONLY'); END;
