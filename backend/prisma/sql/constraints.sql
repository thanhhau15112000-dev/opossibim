-- =============================================================================
-- OPOSSIBIM KTX - PostgreSQL Advanced Integrity Constraints (10 Edge Cases)
-- Run after `prisma db push` or include in initial Prisma SQL migration.
-- =============================================================================

-- Edge Case #3: Khong cho phep 2 sinh vien dang o (ACTIVE) cung 1 giuong
CREATE UNIQUE INDEX IF NOT EXISTS ux_stays_active_bed
  ON stays (bed_id)
  WHERE status = 'ACTIVE';

-- 1 sinh vien chi co toi da 1 hop dong luu tru dang hoat dong (ACTIVE)
CREATE UNIQUE INDEX IF NOT EXISTS ux_stays_active_student
  ON stays (student_id)
  WHERE status = 'ACTIVE';

-- Edge Case #5 & #10: Chi so dien/nuoc moi >= cu, tien khong am, da dong <= tong tien
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_invoices_meter_and_amounts'
  ) THEN
    ALTER TABLE invoices
      ADD CONSTRAINT chk_invoices_meter_and_amounts
      CHECK (
        electric_new >= electric_old
        AND water_new >= water_old
        AND room_fee >= 0
        AND electric_unit_price >= 0
        AND water_unit_price >= 0
        AND electric_fee >= 0
        AND water_fee >= 0
        AND total_amount >= 0
        AND paid_amount >= 0
        AND paid_amount <= total_amount
      );
  END IF;
END $$;

-- Edge Case #7: Bat buoc co ly do tu choi khi don dang ky bi REJECTED
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_registrations_reject_reason'
  ) THEN
    ALTER TABLE registrations
      ADD CONSTRAINT chk_registrations_reject_reason
      CHECK (
        status <> 'REJECTED'
        OR (reject_reason IS NOT NULL AND length(trim(reject_reason)) > 0)
      );
  END IF;
END $$;
