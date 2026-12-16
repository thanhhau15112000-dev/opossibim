-- Phase 1: identity and room inventory. No production credentials or demo accounts.
CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT COLLATE NOCASE NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'STUDENT' CHECK(role IN ('ADMIN','TECHNICIAN','STUDENT')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1))
);
CREATE TABLE students (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  student_code TEXT NOT NULL UNIQUE
);
CREATE TABLE buildings (
  id TEXT PRIMARY KEY NOT NULL,
  code TEXT COLLATE NOCASE NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE rooms (
  id TEXT PRIMARY KEY NOT NULL,
  building_id TEXT NOT NULL REFERENCES buildings(id),
  room_code TEXT COLLATE NOCASE NOT NULL,
  floor INTEGER NOT NULL,
  room_type TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 12),
  monthly_price INTEGER NOT NULL CHECK(monthly_price >= 0),
  maintenance INTEGER NOT NULL DEFAULT 0,
  UNIQUE(building_id,room_code)
);
CREATE TABLE beds (
  id TEXT PRIMARY KEY NOT NULL,
  room_id TEXT NOT NULL REFERENCES rooms(id),
  bed_code TEXT NOT NULL,
  maintenance INTEGER NOT NULL DEFAULT 0,
  UNIQUE(room_id,bed_code)
);
CREATE TRIGGER bed_capacity BEFORE INSERT ON beds
WHEN (SELECT COUNT(*) FROM beds WHERE room_id=NEW.room_id) >=
     (SELECT capacity FROM rooms WHERE id=NEW.room_id)
BEGIN SELECT RAISE(ABORT,'ROOM_FULL'); END;
