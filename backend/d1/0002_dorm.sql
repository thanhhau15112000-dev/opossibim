ALTER TABLE students ADD COLUMN gender TEXT CHECK(gender IN ('MALE','FEMALE','OTHER'));
ALTER TABLE students ADD COLUMN faculty TEXT;
ALTER TABLE buildings ADD COLUMN gender_type TEXT CHECK(gender_type IN ('MALE','FEMALE','MIXED'));
ALTER TABLE rooms ADD COLUMN gender_type TEXT CHECK(gender_type IN ('MALE','FEMALE'));
CREATE TABLE registrations (
 id TEXT PRIMARY KEY NOT NULL, student_id TEXT NOT NULL REFERENCES students(id),
 building_id TEXT NOT NULL REFERENCES buildings(id), desired_room_type TEXT NOT NULL,
 semester TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED')),
 reviewed_by_id TEXT REFERENCES users(id), reviewed_at TEXT, reject_reason TEXT,
 CHECK(status!='REJECTED' OR length(trim(coalesce(reject_reason,'')))>0)
);
CREATE UNIQUE INDEX pending_student ON registrations(student_id) WHERE status='PENDING';
CREATE TABLE stays (
 id TEXT PRIMARY KEY NOT NULL, registration_id TEXT NOT NULL REFERENCES registrations(id),
 student_id TEXT NOT NULL REFERENCES students(id), bed_id TEXT NOT NULL REFERENCES beds(id),
 check_in TEXT NOT NULL, check_out TEXT, monthly_price INTEGER NOT NULL CHECK(monthly_price>=0),
 status TEXT NOT NULL CHECK(status IN ('ACTIVE','TRANSFERRED','COMPLETED')),
 transfer_reason TEXT, handover_at TEXT,
 CHECK((check_out IS NULL)=(status='ACTIVE')), CHECK(check_out>=check_in)
);
CREATE UNIQUE INDEX active_student ON stays(student_id) WHERE status='ACTIVE';
CREATE UNIQUE INDEX active_bed ON stays(bed_id) WHERE status='ACTIVE';
CREATE TRIGGER valid_stay BEFORE INSERT ON stays BEGIN
 SELECT CASE WHEN NOT EXISTS (
 SELECT 1 FROM registrations g JOIN students s ON g.student_id=s.id
 JOIN beds b ON b.id=NEW.bed_id JOIN rooms r ON r.id=b.room_id JOIN buildings t ON t.id=r.building_id
 WHERE g.id=NEW.registration_id AND s.id=NEW.student_id AND g.status='APPROVED'
 AND t.is_active=1 AND r.maintenance=0 AND b.maintenance=0
 AND s.gender=CASE WHEN t.gender_type='MIXED' THEN r.gender_type ELSE t.gender_type END
 ) THEN RAISE(ABORT,'INVALID_ASSIGNMENT') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM stays WHERE (student_id=NEW.student_id OR bed_id=NEW.bed_id)
 AND check_in<coalesce(NEW.check_out,'9999-12-31') AND NEW.check_in<coalesce(check_out,'9999-12-31'))
 THEN RAISE(ABORT,'OVERLAP') END;
END;
CREATE TABLE utility_rates (
 id TEXT PRIMARY KEY NOT NULL, effective_from TEXT NOT NULL UNIQUE, electric_price INTEGER NOT NULL CHECK(electric_price>=0),
 water_price INTEGER NOT NULL CHECK(water_price>=0), created_by_id TEXT NOT NULL REFERENCES users(id)
);
CREATE TABLE utility_readings (
 id TEXT PRIMARY KEY NOT NULL, room_id TEXT NOT NULL REFERENCES rooms(id), rate_id TEXT NOT NULL REFERENCES utility_rates(id),
 recorded_by_id TEXT NOT NULL REFERENCES users(id), period_start TEXT NOT NULL, period_end TEXT NOT NULL,
 electric_old REAL NOT NULL, electric_new REAL NOT NULL, water_old REAL NOT NULL, water_new REAL NOT NULL,
 UNIQUE(room_id,period_start), CHECK(period_end>period_start AND electric_new>=electric_old AND water_new>=water_old AND electric_old>=0 AND water_old>=0)
);
CREATE TABLE invoices (
 id TEXT PRIMARY KEY NOT NULL, student_id TEXT NOT NULL REFERENCES students(id), invoice_code TEXT NOT NULL UNIQUE,
 billing_month TEXT NOT NULL, due_date TEXT NOT NULL, total_amount INTEGER NOT NULL CHECK(total_amount>=0),
 status TEXT NOT NULL DEFAULT 'UNPAID' CHECK(status IN ('UNPAID','PAID')), UNIQUE(student_id,billing_month)
);
CREATE TABLE invoice_items (
 id TEXT PRIMARY KEY NOT NULL, invoice_id TEXT NOT NULL REFERENCES invoices(id), stay_id TEXT NOT NULL REFERENCES stays(id),
 reading_id TEXT REFERENCES utility_readings(id), kind TEXT NOT NULL CHECK(kind IN ('ROOM','ELECTRICITY','WATER')),
 period_start TEXT NOT NULL, period_end TEXT NOT NULL, resident_days INTEGER NOT NULL CHECK(resident_days>0),
 total_resident_days INTEGER, amount INTEGER NOT NULL CHECK(amount>=0),
 CHECK(period_end>period_start AND (kind='ROOM')=(reading_id IS NULL)), UNIQUE(stay_id,kind,period_start,period_end)
);
CREATE TABLE bank_transactions (
 id TEXT PRIMARY KEY NOT NULL, sepay_id TEXT NOT NULL UNIQUE, received_at TEXT NOT NULL, account_number TEXT NOT NULL,
 description TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount>0), status TEXT NOT NULL,
 reviewed_by_id TEXT REFERENCES users(id), reviewed_at TEXT, review_note TEXT
);
CREATE TABLE payments (
 id TEXT PRIMARY KEY NOT NULL, invoice_id TEXT NOT NULL UNIQUE REFERENCES invoices(id),
 transaction_id TEXT NOT NULL UNIQUE REFERENCES bank_transactions(id), confirmed_at TEXT NOT NULL
);
CREATE TRIGGER payment_exact BEFORE INSERT ON payments WHEN NOT EXISTS (
 SELECT 1 FROM invoices i JOIN bank_transactions t ON t.amount=i.total_amount
 WHERE i.id=NEW.invoice_id AND t.id=NEW.transaction_id AND i.status='UNPAID'
) BEGIN SELECT RAISE(ABORT,'INVALID_PAYMENT'); END;
CREATE TRIGGER mark_paid AFTER INSERT ON payments BEGIN
 UPDATE invoices SET status='PAID' WHERE id=NEW.invoice_id;
END;
CREATE TABLE maintenance_requests (
 id TEXT PRIMARY KEY NOT NULL, room_id TEXT NOT NULL REFERENCES rooms(id), reporter_id TEXT NOT NULL REFERENCES users(id),
 shared_with_room INTEGER NOT NULL DEFAULT 1 CHECK(shared_with_room IN (0,1)),
 assigned_technician_id TEXT REFERENCES users(id), title TEXT NOT NULL, description TEXT NOT NULL,
 status TEXT NOT NULL, resolution_note TEXT, completed_at TEXT,
 CHECK(status!='COMPLETED' OR (completed_at IS NOT NULL AND length(trim(coalesce(resolution_note,'')))>0))
);
CREATE TABLE notifications (
 id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), type TEXT NOT NULL,
 message TEXT NOT NULL, reference TEXT, created_at TEXT NOT NULL, read_at TEXT
);
