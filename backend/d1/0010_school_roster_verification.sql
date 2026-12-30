-- School roster imported by the dorm office to cross-check student self-declared profiles
-- before confirming student ID cards during onboarding.
CREATE TABLE IF NOT EXISTS school_roster (
  student_code TEXT PRIMARY KEY NOT NULL,
  full_name TEXT NOT NULL,
  gender TEXT NOT NULL CHECK(gender IN ('MALE','FEMALE')),
  faculty TEXT NOT NULL,
  class_name TEXT,
  email TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','GRADUATED','SUSPENDED')),
  imported_at TEXT NOT NULL
);

ALTER TABLE students ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'PENDING'
  CHECK(verification_status IN ('PENDING','MATCHED','VERIFIED','MISMATCH'));
ALTER TABLE students ADD COLUMN card_checked_at TEXT;
ALTER TABLE students ADD COLUMN card_checked_by_id TEXT REFERENCES users(id);
ALTER TABLE students ADD COLUMN verification_note TEXT;
