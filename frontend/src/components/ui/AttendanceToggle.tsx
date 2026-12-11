import { CheckCircle2, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './ui.css';

export type AttendanceStatus = 'present' | 'absent';

export interface AttendanceToggleProps {
  value: AttendanceStatus;
  onChange: (value: AttendanceStatus) => void;
}

/**
 * Dual outlined attendance toggle matching the reference Attendance table.
 */
export function AttendanceToggle({ value, onChange }: AttendanceToggleProps) {
  const { t } = useTranslation();
  const isPresent = value === 'present';
  return (
    <div className="ui-att-toggle" role="group">
      <button
        type="button"
        aria-pressed={isPresent}
        className={`ui-att-toggle__btn ${isPresent ? 'ui-att-toggle__btn--present' : ''}`}
        onClick={() => onChange('present')}
      >
        <CheckCircle2 size={15} />
        {t('attendance.present')}
      </button>
      <button
        type="button"
        aria-pressed={!isPresent}
        className={`ui-att-toggle__btn ${!isPresent ? 'ui-att-toggle__btn--absent' : ''}`}
        onClick={() => onChange('absent')}
      >
        <XCircle size={15} />
        {t('attendance.absent')}
      </button>
    </div>
  );
}
