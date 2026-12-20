import { useMemo, useState } from 'react';
import { BedDouble, Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Avatar, Badge, Button, ConnectionErrorBanner, DataTable, EmptyState, Input, LoadingSkeleton, Modal,
  SegmentedTabs, Select, type BadgeTone, type TableColumn,
} from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate, formatMoney, todayVn } from '../lib/format';
import type { AvailableBedDto, RegistrationDto, RegistrationState } from '../types/dorm';
import './features.css';

type Tab = 'pending' | 'needsBed' | 'done';

const statusTone: Record<RegistrationState, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
};

/** ADMIN: review applications, then assign a bed to approved ones. Approval alone holds no bed. */
export function RegistrationsView({ onChanged }: { onChanged?: () => void }) {
  const { t } = useTranslation();
  const { data, failed, loading, reload } = useApiData<RegistrationDto[]>('/api/registrations');
  const [tab, setTab] = useState<Tab>('pending');
  const [rejecting, setRejecting] = useState<RegistrationDto | null>(null);
  const [reason, setReason] = useState('');
  const [assigning, setAssigning] = useState<RegistrationDto | null>(null);
  const [busy, setBusy] = useState(false);

  const groups = useMemo(() => {
    const rows = data ?? [];
    return {
      pending: rows.filter((r) => r.status === 'PENDING'),
      needsBed: rows.filter((r) => r.needsBed),
      done: rows.filter((r) => r.status !== 'PENDING' && !r.needsBed),
    };
  }, [data]);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(success);
      reload();
      onChanged?.();
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
      reload();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const approve = (reg: RegistrationDto) =>
    run(() => apiClient.patch(`/api/registrations/${reg.id}/approve`, {}), t('dorm.reg.toastApproved', { name: reg.studentName }));

  const confirmReject = async () => {
    if (!rejecting || reason.trim().length < 3) return;
    const ok = await run(
      () => apiClient.patch(`/api/registrations/${rejecting.id}/reject`, { reason: reason.trim() }),
      t('dorm.reg.toastRejected', { name: rejecting.studentName }),
    );
    if (ok) setRejecting(null);
  };

  const columns: TableColumn<RegistrationDto>[] = [
    {
      key: 'student',
      header: t('dorm.reg.colStudent'),
      render: (r) => (
        <div className="stack-row">
          <Avatar name={r.studentName} />
          <div className="stack-col">
            <span className="cell-primary">{r.studentName}</span>
            <span className="cell-sub">{r.studentCode} • {r.gender ? t(`dorm.gender.${r.gender}`) : '—'}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'choice',
      header: t('dorm.reg.colChoice'),
      render: (r) => (
        <div className="stack-col">
          <span className="cell-primary">{t('dorm.buildingLabel', { code: r.buildingCode })} • {t(`dorm.roomType.${r.desiredRoomType}`, { defaultValue: r.desiredRoomType })}</span>
          <span className="cell-sub">{r.semester}</span>
        </div>
      ),
    },
    { key: 'date', header: t('dorm.reg.colSubmitted'), render: (r) => <span className="cell-sub tabular-nums">{formatDate(r.submittedAt)}</span> },
    {
      key: 'status',
      header: t('dorm.reg.colStatus'),
      render: (r) => (
        <div className="stack-col">
          <Badge tone={statusTone[r.status]}>{t(`registrationStatus.${r.status.toLowerCase()}`)}</Badge>
          {r.rejectReason && <span className="cell-sub">{r.rejectReason}</span>}
        </div>
      ),
    },
    {
      key: 'action',
      header: t('dorm.reg.colAction'),
      align: 'right',
      render: (r) =>
        r.status === 'PENDING' ? (
          <div className="table-action-group">
            <Button size="sm" variant="primary" icon={<Check size={14} />} disabled={busy} onClick={() => void approve(r)}>
              {t('dorm.reg.approve')}
            </Button>
            <Button size="sm" variant="outline" icon={<X size={14} />} disabled={busy} onClick={() => { setReason(''); setRejecting(r); }}>
              {t('dorm.reg.reject')}
            </Button>
          </div>
        ) : r.needsBed ? (
          <Button size="sm" variant="primary" icon={<BedDouble size={14} />} onClick={() => setAssigning(r)}>
            {t('dorm.reg.assignBed')}
          </Button>
        ) : (
          <span className="cell-sub">{r.status === 'APPROVED' ? t('dorm.reg.housed') : '—'}</span>
        ),
    },
  ];

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <>
      {failed && (
        <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={reload} />
      )}
      <div className="section-head section-head--flush">
        <SegmentedTabs<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'pending', label: `${t('dorm.reg.tabPending')} (${groups.pending.length})` },
            { value: 'needsBed', label: `${t('dorm.reg.tabNeedsBed')} (${groups.needsBed.length})` },
            { value: 'done', label: `${t('dorm.reg.tabDone')} (${groups.done.length})` },
          ]}
        />
      </div>

      {groups[tab].length === 0 ? (
        <EmptyState title={t('dorm.reg.empty')} />
      ) : (
        <DataTable columns={columns} rows={groups[tab]} getRowKey={(r) => r.id} />
      )}

      <Modal
        open={rejecting !== null}
        title={t('dorm.reg.rejectTitle')}
        onClose={() => setRejecting(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRejecting(null)}>{t('common.cancel')}</Button>
            <Button variant="primary" disabled={busy || reason.trim().length < 3} onClick={() => void confirmReject()}>
              {t('dorm.reg.confirmReject')}
            </Button>
          </>
        }
      >
        <Input
          id="reject-reason"
          label={t('dorm.reg.reasonLabel')}
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
        />
        {reason.trim().length > 0 && reason.trim().length < 3 && <span className="field-error">{t('dorm.reg.reasonTooShort')}</span>}
      </Modal>

      {assigning && (
        <AssignBedModal
          registration={assigning}
          onClose={() => setAssigning(null)}
          onDone={() => { setAssigning(null); reload(); onChanged?.(); }}
        />
      )}
    </>
  );
}

function AssignBedModal({ registration, onClose, onDone }: { registration: RegistrationDto; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { data: beds, loading } = useApiData<AvailableBedDto[]>(`/api/beds/available?registrationId=${encodeURIComponent(registration.id)}`);
  const [bedId, setBedId] = useState('');
  const [checkIn, setCheckIn] = useState(todayVn());
  const [busy, setBusy] = useState(false);
  const selected = bedId || beds?.[0]?.id || '';

  const submit = async () => {
    setBusy(true);
    try {
      await apiClient.post('/api/stays/check-in', { registrationId: registration.id, bedId: selected, checkIn });
      toast.success(t('dorm.reg.toastCheckedIn', { name: registration.studentName }));
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={t('dorm.reg.assignTitle', { name: registration.studentName })}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={busy || !selected} onClick={() => void submit()}>{t('dorm.reg.confirmCheckIn')}</Button>
        </>
      }
    >
      {loading ? (
        <LoadingSkeleton rows={2} />
      ) : beds && beds.length > 0 ? (
        <div className="form-grid">
          <Select
            id="assign-bed"
            label={t('dorm.reg.bedLabel')}
            value={selected}
            onChange={(e) => setBedId(e.target.value)}
            options={beds.map((b) => ({
              value: b.id,
              label: `${b.preferred ? '★ ' : ''}${t('dorm.buildingLabel', { code: b.buildingCode })} • ${b.roomCode} • ${b.bedCode} • ${formatMoney(b.monthlyPrice)}`,
            }))}
          />
          <Input id="assign-date" type="date" label={t('dorm.checkInDate')} value={checkIn} max={todayVn()} onChange={(e) => setCheckIn(e.target.value)} />
          <span className="cell-sub">{t('dorm.reg.preferredHint')}</span>
        </div>
      ) : (
        <p className="cell-sub">{t('dorm.reg.noBeds')}</p>
      )}
    </Modal>
  );
}
