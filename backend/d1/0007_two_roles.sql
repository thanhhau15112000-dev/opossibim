-- The dorm office handles repairs itself, so only ADMIN and STUDENT remain.
-- 0001's CHECK still lists TECHNICIAN; rebuilding users would touch every table that references it,
-- so these triggers enforce the two roles and old technician accounts lose access.
UPDATE users SET is_active=0 WHERE role NOT IN ('ADMIN','STUDENT');
DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role NOT IN ('ADMIN','STUDENT'));
CREATE TRIGGER user_role_insert BEFORE INSERT ON users WHEN NEW.role NOT IN ('ADMIN','STUDENT')
BEGIN SELECT RAISE(ABORT, 'INVALID_ROLE'); END;
CREATE TRIGGER user_role_update BEFORE UPDATE OF role ON users WHEN NEW.role NOT IN ('ADMIN','STUDENT')
BEGIN SELECT RAISE(ABORT, 'INVALID_ROLE'); END;
