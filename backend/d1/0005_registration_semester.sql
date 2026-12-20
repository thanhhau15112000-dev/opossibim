-- One live application per student and semester, submission time, and fast inbox reads.
ALTER TABLE registrations ADD COLUMN submitted_at TEXT;
CREATE UNIQUE INDEX registration_semester ON registrations(student_id,semester) WHERE status!='REJECTED';
CREATE INDEX notifications_user ON notifications(user_id,created_at);
