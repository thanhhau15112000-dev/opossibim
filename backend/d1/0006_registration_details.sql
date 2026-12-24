-- Application details a real dorm form asks for: priority group (checked against papers at check-in) and a short note.
ALTER TABLE registrations ADD COLUMN priority_group TEXT NOT NULL DEFAULT 'NONE'
  CHECK(priority_group IN ('NONE','POLICY','POOR','ETHNIC_REMOTE','ORPHAN_DISABLED'));
ALTER TABLE registrations ADD COLUMN note TEXT CHECK(note IS NULL OR length(note) BETWEEN 1 AND 300);
-- The reviewer's note to the student on approval (a rejection keeps its required reject_reason),
-- and the sender's free-text note a notification carries next to its translated sentence.
ALTER TABLE registrations ADD COLUMN review_note TEXT CHECK(review_note IS NULL OR length(review_note) BETWEEN 1 AND 300);
ALTER TABLE notifications ADD COLUMN note TEXT;
