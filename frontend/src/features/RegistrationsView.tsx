import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  SegmentedTabs,
  type BadgeTone,
  type TableColumn,
} from '../components/ui';
import type { DormRegistration, RegistrationStatus } from '../types/student';
import './features.css';

export interface RegistrationsViewProps {
  registrations: DormRegistration[];
  onApprove: (id: string) => void;
  onReject: (id: string, reason: string) => void;
}

const statusToneMap: Record<RegistrationStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function RegistrationsView({
  registrations,
  onApprove,
  onReject,
}: RegistrationsViewProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<'all' | RegistrationStatus>('all');
  const [rejectTarget, setRejectTarget] = useState<DormRegistration | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const visible = registrations.filter(
    (item) => filter === 'all' || item.status === filter,
  );

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    onReject(rejectTarget.id, rejectReason.trim());
    setRejectReason('');
    setRejectTarget(null);
  };

  const columns: TableColumn<DormRegistration>[] = [
    {
      key: 'student',
      header: t('registrations.colStudent'),
      render: (reg) => (
        <div className="stack-row">
          <Avatar name={reg.studentName} />
          <div className="stack-col">
            <span className="cell-primary">{reg.studentName}</span>
            <span className="cell-sub">{reg.studentCode}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'pref',
      header: t('registrations.colPreference'),
      render: (reg) => (
        <div className="stack-col">
          <span className="cell-primary">{reg.preferredBuilding}</span>
          <span className="cell-sub">{reg.roomType}</span>
        </div>
      ),
    },
    {
      key: 'submittedAt',
      header: t('registrations.colDate'),
      render: (reg) => <span className="cell-sub">{reg.submittedAt}</span>,
    },
    {
      key: 'status',
      header: t('registrations.colStatus'),
      render: (reg) => (
        <div className="stack-col">
          <Badge tone={statusToneMap[reg.status]}>
            {t(`registrationStatus.${reg.status}`)}
          </Badge>
          {reg.rejectReason && <span className="cell-sub">{reg.rejectReason}</span>}
        </div>
      ),
    },
    {
      key: 'action',
      header: t('registrations.colAction'),
      align: 'right',
      render: (reg) =>
        reg.status === 'pending' ? (
          <div className="toolbar-actions" style={{ justifyContent: 'flex-end' }}>
            <Button
              size="sm"
              icon={<Check size={14} />}
              onClick={() => onApprove(reg.id)}
            >
              {t('registrations.approve')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<X size={14} />}
              onClick={() => setRejectTarget(reg)}
            >
              {t('registrations.reject')}
            </Button>
          </div>
        ) : (
          <span className="cell-sub">—</span>
        ),
    },
  ];

  return (
    <>
      <div className="section-head section-head--flush">
        <SegmentedTabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('registrations.all') },
            { value: 'pending', label: t('registrations.pending') },
            { value: 'approved', label: t('registrations.approved') },
            { value: 'rejected', label: t('registrations.rejected') },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        rows={visible}
        getRowKey={(r) => r.id}
        headerStyle="title"
      />

      <Modal
        open={Boolean(rejectTarget)}
        title={t('registrations.rejectModalTitle')}
        onClose={() => setRejectTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="reject-reg-form">
              {t('registrations.confirmReject')}
            </Button>
          </>
        }
      >
        <form id="reject-reg-form" className="form-grid" onSubmit={handleConfirmReject}>
          <Input
            id="reject-reason"
            label={t('registrations.rejectReasonLabel')}
            placeholder={t('registrations.rejectReasonPlaceholder')}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            required
          />
        </form>
      </Modal>
    </>
  );
}
