-- Cash payments recorded by staff, damage charges on the final invoice, and a family contact per student.
-- payments and invoice_items are rebuilt because SQLite cannot alter CHECK, NOT NULL or table UNIQUE.
-- No table references either one, so dropping the old copy cannot break a foreign key.

ALTER TABLE students ADD COLUMN emergency_name TEXT;
ALTER TABLE students ADD COLUMN emergency_phone TEXT;

CREATE TABLE payments_new (
 id TEXT PRIMARY KEY NOT NULL,
 invoice_id TEXT NOT NULL UNIQUE REFERENCES invoices(id),
 method TEXT NOT NULL CHECK(method IN ('BANK','CASH')),
 transaction_id TEXT UNIQUE REFERENCES bank_transactions(id),
 recorded_by_id TEXT REFERENCES users(id),
 confirmed_at TEXT NOT NULL,
 CHECK((method='BANK' AND transaction_id IS NOT NULL)
    OR (method='CASH' AND transaction_id IS NULL AND recorded_by_id IS NOT NULL))
);
INSERT INTO payments_new(id,invoice_id,method,transaction_id,recorded_by_id,confirmed_at)
 SELECT id,invoice_id,'BANK',transaction_id,NULL,confirmed_at FROM payments;
DROP TABLE payments;
ALTER TABLE payments_new RENAME TO payments;

-- A payment always settles the whole unpaid invoice. A bank payment must use a transfer of exactly that amount.
CREATE TRIGGER payment_exact BEFORE INSERT ON payments WHEN NOT EXISTS (
 SELECT 1 FROM invoices i WHERE i.id=NEW.invoice_id AND i.status='UNPAID' AND (NEW.method='CASH' OR EXISTS (
  SELECT 1 FROM bank_transactions t WHERE t.id=NEW.transaction_id AND t.amount=i.total_amount))
) BEGIN SELECT RAISE(ABORT,'INVALID_PAYMENT'); END;
CREATE TRIGGER mark_paid AFTER INSERT ON payments BEGIN
 UPDATE invoices SET status='PAID' WHERE id=NEW.invoice_id;
END;

CREATE TABLE invoice_items_new (
 id TEXT PRIMARY KEY NOT NULL,
 invoice_id TEXT NOT NULL REFERENCES invoices(id),
 stay_id TEXT NOT NULL REFERENCES stays(id),
 reading_id TEXT REFERENCES utility_readings(id),
 kind TEXT NOT NULL CHECK(kind IN ('ROOM','ELECTRICITY','WATER','DAMAGE')),
 period_start TEXT NOT NULL, period_end TEXT NOT NULL,
 resident_days INTEGER CHECK(resident_days>0),
 total_resident_days INTEGER,
 amount INTEGER NOT NULL CHECK(amount>=0),
 note TEXT,
 -- Utility lines link a meter reading. Room and damage lines do not.
 CHECK((kind IN ('ELECTRICITY','WATER'))=(reading_id IS NOT NULL)),
 -- Usage lines cover a stay period. A damage line is dated on the handover day and must say what was damaged.
 CHECK(CASE WHEN kind='DAMAGE'
   THEN period_end=period_start AND resident_days IS NULL AND length(trim(coalesce(note,'')))>0
   ELSE period_end>period_start AND resident_days IS NOT NULL END)
);
INSERT INTO invoice_items_new(id,invoice_id,stay_id,reading_id,kind,period_start,period_end,resident_days,total_resident_days,amount)
 SELECT id,invoice_id,stay_id,reading_id,kind,period_start,period_end,resident_days,total_resident_days,amount FROM invoice_items;
DROP TABLE invoice_items;
ALTER TABLE invoice_items_new RENAME TO invoice_items;
-- One usage line per stay, kind and period. Several damage lines may share a handover day.
CREATE UNIQUE INDEX invoice_items_usage ON invoice_items(stay_id,kind,period_start,period_end) WHERE kind!='DAMAGE';
