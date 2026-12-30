-- Extend maintenance_requests to persist ticket codes, category, priority, timestamps, and cancellation details.
ALTER TABLE maintenance_requests ADD COLUMN ticket_code TEXT;
ALTER TABLE maintenance_requests ADD COLUMN category TEXT NOT NULL DEFAULT 'Điện';
ALTER TABLE maintenance_requests ADD COLUMN priority TEXT NOT NULL DEFAULT 'medium'
  CHECK(priority IN ('low','medium','urgent'));
ALTER TABLE maintenance_requests ADD COLUMN created_at TEXT NOT NULL DEFAULT '';
ALTER TABLE maintenance_requests ADD COLUMN started_at TEXT;
ALTER TABLE maintenance_requests ADD COLUMN cancelled_at TEXT;
ALTER TABLE maintenance_requests ADD COLUMN cancel_reason TEXT
  CHECK(cancel_reason IS NULL OR cancel_reason IN ('duplicate','working','not_dorm','other'));
ALTER TABLE maintenance_requests ADD COLUMN cancel_note TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS ux_maintenance_ticket_code
  ON maintenance_requests(ticket_code) WHERE ticket_code IS NOT NULL;

CREATE TRIGGER IF NOT EXISTS maintenance_status_insert BEFORE INSERT ON maintenance_requests
WHEN NEW.status NOT IN ('NEW','IN_PROGRESS','COMPLETED','CANCELLED')
BEGIN SELECT RAISE(ABORT, 'INVALID_STATUS'); END;

CREATE TRIGGER IF NOT EXISTS maintenance_status_update BEFORE UPDATE OF status ON maintenance_requests
WHEN NEW.status NOT IN ('NEW','IN_PROGRESS','COMPLETED','CANCELLED')
BEGIN SELECT RAISE(ABORT, 'INVALID_STATUS'); END;
