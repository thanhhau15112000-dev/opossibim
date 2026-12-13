import { useState } from 'react';
import { Plus, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  type BadgeTone,
  type TableColumn,
} from '../components/ui';
import type { MaintenanceStatus, MaintenanceTicket } from '../types/student';
import './features.css';

export interface AttendanceViewProps {
  tickets: MaintenanceTicket[];
  onCreateTicket: (ticket: Omit<MaintenanceTicket, 'id' | 'ticketCode' | 'createdAt' | 'status'>) => void;
  onAdvanceTicket: (id: string) => void;
}

const ticketToneMap: Record<MaintenanceStatus, BadgeTone> = {
  new: 'danger',
  assigned: 'info',
  in_progress: 'warning',
  completed: 'success',
};

export function AttendanceView({
  tickets,
  onCreateTicket,
  onAdvanceTicket,
}: AttendanceViewProps) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [roomCode, setRoomCode] = useState('A-101');
  const [reportedBy, setReportedBy] = useState('Nguyễn Minh Anh');
  const [equipment, setEquipment] = useState('');
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!equipment.trim() || !description.trim()) return;
    onCreateTicket({
      roomCode: roomCode.trim(),
      reportedBy: reportedBy.trim(),
      equipment: equipment.trim(),
      description: description.trim(),
    });
    setEquipment('');
    setDescription('');
    setModalOpen(false);
  };

  const columns: TableColumn<MaintenanceTicket>[] = [
    {
      key: 'ticket',
      header: t('maintenance.colTicket'),
      render: (tk) => (
        <div className="stack-col">
          <span className="cell-primary">{tk.ticketCode}</span>
          <span className="cell-sub">
            Phòng {tk.roomCode} • {tk.createdAt}
          </span>
        </div>
      ),
    },
    {
      key: 'equipment',
      header: t('maintenance.colEquipment'),
      render: (tk) => (
        <div className="stack-col">
          <span className="cell-primary">{tk.equipment}</span>
          <span className="cell-sub">{tk.description}</span>
          {tk.resolutionNote && (
            <span className="cell-sub">Kết quả: {tk.resolutionNote}</span>
          )}
        </div>
      ),
    },
    {
      key: 'technician',
      header: t('maintenance.colTechnician'),
      render: (tk) => (
        <span className="cell-sub">
          {tk.technician ?? t('maintenance.unassigned')}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('maintenance.colStatus'),
      render: (tk) => (
        <Badge tone={ticketToneMap[tk.status]}>
          {t(`maintenanceStatus.${tk.status}`)}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: t('maintenance.colAction'),
      align: 'right',
      render: (tk) => {
        if (tk.status === 'completed') {
          return <span className="cell-sub">—</span>;
        }
        const label =
          tk.status === 'new'
            ? t('maintenance.assignBtn')
            : tk.status === 'assigned'
              ? t('maintenance.startBtn')
              : t('maintenance.completeBtn');
        return (
          <Button
            size="sm"
            variant={tk.status === 'in_progress' ? 'primary' : 'outline'}
            icon={<Wrench size={14} />}
            onClick={() => onAdvanceTicket(tk.id)}
          >
            {label}
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <div className="section-head section-head--flush">
        <h2 className="section-title">{t('maintenance.sectionTitle')}</h2>
        <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
          {t('maintenance.createTicket')}
        </Button>
      </div>

      <DataTable
        columns={columns}
        rows={tickets}
        getRowKey={(tk) => tk.id}
        headerStyle="title"
      />

      <Modal
        open={modalOpen}
        title={t('maintenance.modalCreateTitle')}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="create-ticket-form">
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="create-ticket-form" className="form-grid" onSubmit={handleSubmit}>
          <div className="settings-grid-2">
            <Input
              id="tk-room"
              label={t('maintenance.fieldRoom')}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              required
            />
            <Input
              id="tk-reporter"
              label={t('maintenance.fieldReporter')}
              value={reportedBy}
              onChange={(e) => setReportedBy(e.target.value)}
              required
            />
          </div>
          <Input
            id="tk-equipment"
            label={t('maintenance.fieldEquipment')}
            placeholder={t('maintenance.fieldEquipmentPlaceholder')}
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            required
          />
          <Input
            id="tk-desc"
            label={t('maintenance.fieldDescription')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </form>
      </Modal>
    </>
  );
}
