import { useMemo, useState } from 'react';
import { Download, Filter, MoreHorizontal, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  SearchInput,
  Select,
  type BadgeTone,
  type TableColumn,
} from '../components/ui';
import type { FeeStatus, Student, StudentStatus } from '../types/student';
import './features.css';

export interface StudentsViewProps {
  students: Student[];
  globalSearch: string;
  onAddStudent: (student: Omit<Student, 'id'>) => void;
}

const statusToneMap: Record<StudentStatus, BadgeTone> = {
  active: 'success',
  paused: 'warning',
  inactive: 'neutral',
};

const feeToneMap: Record<FeeStatus, BadgeTone> = {
  paid: 'success',
  pending: 'warning',
  overdue: 'danger',
};

/**
 * Student directory view with search, status filter, CSV export, and add modal.
 */
export function StudentsView({ students, globalSearch, onAddStudent }: StudentsViewProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');
  const [showFilterSelect, setShowFilterSelect] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [className, setClassName] = useState('KTPM-01');
  const [major, setMajor] = useState('Kỹ thuật phần mềm');
  const [year, setYear] = useState('year1');

  const combinedQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return students.filter((st) => {
      const matchesStatus = statusFilter === 'all' || st.status === statusFilter;
      if (!matchesStatus) return false;
      if (!combinedQuery) return true;
      return (
        st.name.toLowerCase().includes(combinedQuery) ||
        st.code.toLowerCase().includes(combinedQuery) ||
        st.className.toLowerCase().includes(combinedQuery) ||
        st.major.toLowerCase().includes(combinedQuery)
      );
    });
  }, [students, statusFilter, combinedQuery]);

  const formatYear = (yearKey: string) =>
    ['year1', 'year2', 'year3', 'year4'].includes(yearKey) ? t(`students.${yearKey}`) : yearKey;

  const columns: TableColumn<Student>[] = [
    {
      key: 'name',
      header: t('students.colStudent'),
      render: (st) => (
        <div className="stack-row">
          <Avatar name={st.name} />
          <div className="stack-col">
            <span className="cell-primary">{st.name}</span>
            <span className="cell-sub">{t('students.codePrefix', { code: st.code })}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'className',
      header: t('students.colClass'),
      render: (st) => <span className="cell-primary">{st.className}</span>,
    },
    {
      key: 'major',
      header: t('students.colMajorYear'),
      render: (st) => (
        <div className="stack-col">
          <span className="cell-primary">{st.major}</span>
          <span className="cell-sub">{formatYear(st.year)}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: t('students.colStatus'),
      render: (st) => <Badge tone={statusToneMap[st.status]}>{t(`status.${st.status}`)}</Badge>,
    },
    {
      key: 'feeStatus',
      header: t('students.colFee'),
      render: (st) => (
        <Badge tone={feeToneMap[st.feeStatus]} variant="text">
          {t(`feeStatus.${st.feeStatus}`)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t('students.colActions'),
      align: 'right',
      render: () => (
        <Button variant="ghost" size="sm" aria-label={t('common.options')}>
          <MoreHorizontal size={16} />
        </Button>
      ),
    },
  ];

  const handleExportCsv = () => {
    const header = t('students.csvHeader');
    const lines = filtered.map(
      (s) =>
        `"${s.code}","${s.name}","${s.className}","${s.major}","${formatYear(s.year)}","${t(`status.${s.status}`)}","${t(`feeStatus.${s.feeStatus}`)}"`,
    );
    const blob = new Blob([`\uFEFF${[header, ...lines].join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = t('students.csvFilename');
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;
    onAddStudent({
      name: name.trim(),
      code: code.trim(),
      className: className.trim(),
      major: major.trim(),
      year,
      status: 'active',
      feeStatus: 'pending',
    });
    setName('');
    setCode('');
    setModalOpen(false);
  };

  return (
    <>
      <Card className="toolbar-card">
        <SearchInput
          bordered
          style={{ width: 320, maxWidth: '100%' }}
          placeholder={t('students.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="toolbar-actions">
          {showFilterSelect && (
            <Select
              aria-label={t('students.filterAria')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | StudentStatus)}
              options={[
                { value: 'all', label: t('students.allStatuses') },
                { value: 'active', label: t('status.active') },
                { value: 'paused', label: t('status.paused') },
                { value: 'inactive', label: t('status.inactive') },
              ]}
            />
          )}
          <Button
            variant="outline"
            icon={<Filter size={15} />}
            onClick={() => setShowFilterSelect((prev) => !prev)}
          >
            {t('students.filter')}
          </Button>
          <Button variant="outline" icon={<Download size={15} />} onClick={handleExportCsv}>
            {t('students.export')}
          </Button>
          <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
            {t('students.addStudent')}
          </Button>
        </div>
      </Card>

      <DataTable
        columns={columns}
        rows={filtered}
        getRowKey={(s) => s.id}
        headerStyle="uppercase"
        summaryText={t('students.summary', { shown: filtered.length, total: students.length })}
        page={1}
        totalPages={1}
        onPageChange={() => {}}
      />

      <Modal
        open={modalOpen}
        title={t('students.modalTitle')}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="add-student-form">
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="add-student-form" className="form-grid" onSubmit={handleSubmit}>
          <Input
            id="st-name"
            label={t('students.fieldName')}
            placeholder={t('students.fieldNamePlaceholder')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="settings-grid-2">
            <Input
              id="st-code"
              label={t('students.fieldCode')}
              placeholder={t('students.fieldCodePlaceholder')}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
            <Input
              id="st-class"
              label={t('students.fieldClass')}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            />
          </div>
          <div className="settings-grid-2">
            <Input
              id="st-major"
              label={t('students.fieldMajor')}
              value={major}
              onChange={(e) => setMajor(e.target.value)}
            />
            <Select
              id="st-year"
              label={t('students.fieldYear')}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              options={[
                { value: 'year1', label: t('students.year1') },
                { value: 'year2', label: t('students.year2') },
                { value: 'year3', label: t('students.year3') },
                { value: 'year4', label: t('students.year4') },
              ]}
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
