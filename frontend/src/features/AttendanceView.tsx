import { useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  AttendanceToggle,
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  type AttendanceStatus,
  type TableColumn,
} from '../components/ui';
import { initialAttendance } from '../data/mockData';
import type { AttendanceRecord } from '../types/student';
import './features.css';

/**
 * Daily attendance sheet matching the reference Attendance screen.
 */
export function AttendanceView() {
  const { t } = useTranslation();
  const [records, setRecords] = useState<AttendanceRecord[]>(initialAttendance);
  const [saved, setSaved] = useState(false);

  const updateStatus = (studentId: string, status: AttendanceStatus) => {
    setSaved(false);
    setRecords((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, status } : r)),
    );
  };

  const markAllPresent = () => {
    setSaved(false);
    setRecords((prev) => prev.map((r) => ({ ...r, status: 'present' })));
  };

  const columns: TableColumn<AttendanceRecord>[] = [
    {
      key: 'student',
      header: t('attendance.colStudent'),
      render: (r) => (
        <div className="stack-row">
          <Avatar name={r.studentName} />
          <span className="cell-primary">{r.studentName}</span>
        </div>
      ),
    },
    {
      key: 'className',
      header: t('attendance.colClass'),
      render: (r) => <span className="cell-sub">{r.className}</span>,
    },
    {
      key: 'checkInTime',
      header: t('attendance.colCheckIn'),
      render: (r) => (
        <span className="stack-row" style={{ gap: 6, color: 'var(--color-text-secondary)' }}>
          <Clock size={14} />
          <span className="tabular-nums">{r.checkInTime}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: t('attendance.colStatus'),
      render: (r) => (
        <AttendanceToggle
          value={r.status}
          onChange={(next) => updateStatus(r.studentId, next)}
        />
      ),
    },
  ];

  return (
    <>
      <Card className="toolbar-card">
        <div className="stack-row" style={{ gap: 8 }}>
          <Calendar size={18} color="var(--color-text-secondary)" />
          <span className="cell-primary">{t('attendance.todayLabel')}</span>
          {saved && <Badge tone="success">{t('common.saved')}</Badge>}
        </div>

        <div className="toolbar-actions">
          <Button variant="secondary" onClick={markAllPresent}>
            {t('attendance.markAllPresent')}
          </Button>
          <Button onClick={() => setSaved(true)}>{t('attendance.saveAttendance')}</Button>
        </div>
      </Card>

      <DataTable
        columns={columns}
        rows={records}
        getRowKey={(r) => r.studentId}
        headerStyle="title"
      />
    </>
  );
}
