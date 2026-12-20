import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Badge, Button, ConnectionErrorBanner, DataTable, EmptyState, LoadingSkeleton, SearchInput, type TableColumn,
} from '../components/ui';
import { useApiData } from '../hooks/useApiData';
import { csvCell, formatDate } from '../lib/format';
import type { StayDto } from '../types/dorm';
import './features.css';

/** ADMIN resident list: read-only lookup and CSV export. Bed changes happen on the room map. */
export function StudentsView({ globalSearch = '' }: { globalSearch?: string }) {
  const { t } = useTranslation();
  const { data, failed, loading, reload } = useApiData<StayDto[]>('/api/stays');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const needle = (query || globalSearch).trim().toLowerCase();
    return (data ?? []).filter((s) => !needle || `${s.studentCode} ${s.studentName}`.toLowerCase().includes(needle));
  }, [data, query, globalSearch]);

  const exportCsv = () => {
    const header = [t('dorm.residents.colCode'), t('dorm.residents.colName'), t('dorm.residents.colPhone'), t('dorm.residents.colFaculty'),
      t('dorm.residents.colPlace'), t('dorm.checkInDate'), t('dorm.residents.colEmergency'), t('dorm.residents.colDebt')];
    const lines = rows.map((s) => [s.studentCode, s.studentName, s.phone, s.faculty,
      `${s.buildingCode} ${s.roomCode} ${s.bedCode}`, s.checkIn, `${s.emergencyName ?? ''} ${s.emergencyPhone ?? ''}`.trim(), s.unpaidInvoices]
      .map(csvCell).join(','));
    const blob = new Blob([`\uFEFF${[header.map(csvCell).join(','), ...lines].join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `residents-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns: TableColumn<StayDto>[] = [
    {
      key: 'student', header: t('dorm.residents.colName'),
      render: (s) => <div className="stack-col"><span className="cell-primary">{s.studentName}</span><span className="cell-sub">{s.studentCode} • {s.faculty ?? '—'}</span></div>,
    },
    {
      key: 'place', header: t('dorm.residents.colPlace'),
      render: (s) => <div className="stack-col"><span className="cell-primary tabular-nums">{s.roomCode} • {s.bedCode}</span><span className="cell-sub">{t('dorm.buildingLabel', { code: s.buildingCode })} • {t('dorm.checkInSince', { date: formatDate(s.checkIn) })}</span></div>,
    },
    { key: 'phone', header: t('dorm.residents.colPhone'), render: (s) => <span className="cell-sub tabular-nums">{s.phone ?? '—'}</span> },
    {
      key: 'emergency', header: t('dorm.residents.colEmergency'),
      render: (s) => <span className="cell-sub">{s.emergencyName ? `${s.emergencyName} • ${s.emergencyPhone}` : '—'}</span>,
    },
    {
      key: 'debt', header: t('dorm.residents.colDebt'), align: 'right',
      render: (s) => s.unpaidInvoices > 0
        ? <Badge tone="danger">{t('dorm.residents.unpaid', { count: s.unpaidInvoices })}</Badge>
        : <Badge tone="success">{t('dorm.residents.noDebt')}</Badge>,
    },
  ];

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <>
      {failed && <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={reload} />}
      <div className="section-head section-head--flush">
        <SearchInput bordered value={query} placeholder={t('dorm.residents.search')} onChange={(e) => setQuery(e.target.value)} />
        <Button variant="outline" icon={<Download size={15} />} disabled={rows.length === 0} onClick={exportCsv}>{t('dorm.residents.export')}</Button>
      </div>
      {rows.length === 0
        ? <EmptyState title={t('dorm.residents.empty')} />
        : <DataTable columns={columns} rows={rows} getRowKey={(s) => s.id} summaryText={t('dorm.residents.summary', { count: rows.length })} />}
    </>
  );
}
