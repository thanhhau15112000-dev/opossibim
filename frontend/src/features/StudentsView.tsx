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
import type { InvoiceStatus, Resident, StayStatus } from '../types/student';
import './features.css';

export interface StudentsViewProps {
  residents: Resident[];
  globalSearch: string;
  onAddResident: (resident: Omit<Resident, 'id'>) => void;
}

const stayToneMap: Record<StayStatus, BadgeTone> = {
  staying: 'success',
  pending_checkin: 'warning',
  checked_out: 'neutral',
};

const feeToneMap: Record<InvoiceStatus, BadgeTone> = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
};

export function StudentsView({
  residents,
  globalSearch,
  onAddResident,
}: StudentsViewProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StayStatus>('all');
  const [showFilterSelect, setShowFilterSelect] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [phone, setPhone] = useState('');
  const [building, setBuilding] = useState('Tòa A');
  const [roomCode, setRoomCode] = useState('A-102');
  const [bedCode, setBedCode] = useState('G-03');

  const combinedQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return residents.filter((res) => {
      const matchesStatus = statusFilter === 'all' || res.stayStatus === statusFilter;
      if (!matchesStatus) return false;
      if (!combinedQuery) return true;
      return (
        res.name.toLowerCase().includes(combinedQuery) ||
        res.studentCode.toLowerCase().includes(combinedQuery) ||
        res.roomCode.toLowerCase().includes(combinedQuery) ||
        res.building.toLowerCase().includes(combinedQuery)
      );
    });
  }, [residents, statusFilter, combinedQuery]);

  const columns: TableColumn<Resident>[] = [
    {
      key: 'name',
      header: t('residents.colResident'),
      render: (res) => (
        <div className="stack-row">
          <Avatar name={res.name} />
          <div className="stack-col">
            <span className="cell-primary">{res.name}</span>
            <span className="cell-sub">
              {t('residents.codePrefix', { code: res.studentCode })}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'room',
      header: t('residents.colRoomBed'),
      render: (res) => (
        <div className="stack-col">
          <span className="cell-primary">
            {res.building} • {res.roomCode}
          </span>
          <span className="cell-sub">Giường {res.bedCode}</span>
        </div>
      ),
    },
    {
      key: 'phone',
      header: t('residents.colPhone'),
      render: (res) => <span className="cell-sub tabular-nums">{res.phone}</span>,
    },
    {
      key: 'stayStatus',
      header: t('residents.colStayStatus'),
      render: (res) => (
        <Badge tone={stayToneMap[res.stayStatus]}>
          {t(`stayStatus.${res.stayStatus}`)}
        </Badge>
      ),
    },
    {
      key: 'feeStatus',
      header: t('residents.colFee'),
      render: (res) => (
        <Badge tone={feeToneMap[res.feeStatus]} variant="text">
          {t(`invoiceStatus.${res.feeStatus}`)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t('residents.colActions'),
      align: 'right',
      render: () => (
        <Button variant="ghost" size="sm" aria-label={t('common.options')}>
          <MoreHorizontal size={16} />
        </Button>
      ),
    },
  ];

  const handleExportCsv = () => {
    const header = t('residents.csvHeader');
    const lines = filtered.map(
      (s) =>
        `"${s.studentCode}","${s.name}","${s.phone}","${s.building}","${s.roomCode}","${s.bedCode}","${t(`stayStatus.${s.stayStatus}`)}","${t(`invoiceStatus.${s.feeStatus}`)}"`,
    );
    const blob = new Blob([`\uFEFF${[header, ...lines].join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = t('residents.csvFilename');
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !studentCode.trim()) return;
    onAddResident({
      name: name.trim(),
      studentCode: studentCode.trim(),
      phone: phone.trim() || '0900 000 000',
      building: building.trim(),
      roomCode: roomCode.trim(),
      bedCode: bedCode.trim(),
      stayStatus: 'staying',
      feeStatus: 'unpaid',
    });
    setName('');
    setStudentCode('');
    setPhone('');
    setModalOpen(false);
  };

  return (
    <>
      <Card className="toolbar-card">
        <SearchInput
          bordered
          style={{ width: 320, maxWidth: '100%' }}
          placeholder={t('residents.searchPlaceholder')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="toolbar-actions">
          {showFilterSelect && (
            <Select
              aria-label={t('residents.filterAria')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | StayStatus)}
              options={[
                { value: 'all', label: t('residents.allStatuses') },
                { value: 'staying', label: t('stayStatus.staying') },
                { value: 'pending_checkin', label: t('stayStatus.pending_checkin') },
                { value: 'checked_out', label: t('stayStatus.checked_out') },
              ]}
            />
          )}
          <Button
            variant="outline"
            icon={<Filter size={15} />}
            onClick={() => setShowFilterSelect((prev) => !prev)}
          >
            {t('residents.filter')}
          </Button>
          <Button variant="outline" icon={<Download size={15} />} onClick={handleExportCsv}>
            {t('residents.export')}
          </Button>
          <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
            {t('residents.addResident')}
          </Button>
        </div>
      </Card>

      <DataTable
        columns={columns}
        rows={filtered}
        getRowKey={(s) => s.id}
        headerStyle="uppercase"
        summaryText={t('residents.summary', {
          shown: filtered.length,
          total: residents.length,
        })}
        page={1}
        totalPages={1}
        onPageChange={() => {}}
      />

      <Modal
        open={modalOpen}
        title={t('residents.modalTitle')}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="add-resident-form">
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="add-resident-form" className="form-grid" onSubmit={handleSubmit}>
          <Input
            id="res-name"
            label={t('residents.fieldName')}
            placeholder={t('residents.fieldNamePlaceholder')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="settings-grid-2">
            <Input
              id="res-code"
              label={t('residents.fieldCode')}
              placeholder={t('residents.fieldCodePlaceholder')}
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              required
            />
            <Input
              id="res-phone"
              label={t('residents.fieldPhone')}
              placeholder={t('residents.fieldPhonePlaceholder')}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className="settings-grid-2">
            <Select
              id="res-building"
              label={t('residents.fieldBuilding')}
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              options={[
                { value: 'Tòa A', label: 'Tòa A' },
                { value: 'Tòa B', label: 'Tòa B' },
              ]}
            />
            <Input
              id="res-room"
              label={t('residents.fieldRoom')}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
            />
          </div>
          <Input
            id="res-bed"
            label={t('residents.fieldBed')}
            value={bedCode}
            onChange={(e) => setBedCode(e.target.value)}
          />
        </form>
      </Modal>
    </>
  );
}
