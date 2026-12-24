import { useMemo, useState } from 'react';
import { BedDouble, Check, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Avatar, Badge, Button, ConnectionErrorBanner, DataTable, EmptyState, Input, LoadingSkeleton, Modal,
  SegmentedTabs, Swap, Select, type BadgeTone, type TableColumn,
} from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate, formatMoney, todayVn } from '../lib/format';
import { pendingQueue } from './registrationQueue';
import type { AvailableBedDto, RegistrationDto, RegistrationState } from '../types/dorm';
import './features.css';

type Tab = 'pending' | 'needsBed' | 'done';
type Decision = 'approve' | 'reject';

/** One-tap phrases for the most common notes, so the reviewer rarely types. */
const noteTemplates: Record<Decision, string[]> = {
  approve: ['approveDocs', 'approveCheckIn', 'approveFloor'],
  reject: ['rejectFull', 'rejectProfile', 'rejectPriority', 'rejectHoused'],
};

const statusTone: Record<RegistrationState, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
};

/** ADMIN: review applications, then assign a bed to approved ones. Approval alone holds no bed. */
export function RegistrationsView({ onChanged }: { onChanged?: () => void }) {
  const { t } = useTranslation();
  const { data, failed, loading, reload } = useApiData<RegistrationDto[]>('/api/registrations');
  // The dashboard links here with the tab to show or the application to open for review.
  const intent = (useLocation().state ?? {}) as { tab?: Tab; review?: string };
  const [tab, setTab] = useState<Tab>(intent.tab ?? 'pending');
  const [reviewing, setReviewing] = useState<{ id: string; decision: Decision } | null>(
    intent.review ? { id: intent.review, decision: 'approve' } : null,
  );
  const [assigning, setAssigning] = useState<RegistrationDto | null>(null);
  const [busy, setBusy] = useState(false);

  const groups = useMemo(() => {
    const rows = data ?? [];
    return {
      pending: pendingQueue(rows),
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

  /** Sends the decision; on success the next pending application opens, so a batch is reviewed without leaving the panel. */
  const decide = async (reg: RegistrationDto, decision: Decision, text: string) => {
    const ok = decision === 'approve'
      ? await run(() => apiClient.patch(`/api/registrations/${reg.id}/approve`, { note: text || undefined }), t('dorm.reg.toastApproved', { name: reg.studentName }))
      : await run(() => apiClient.patch(`/api/registrations/${reg.id}/reject`, { reason: text }), t('dorm.reg.toastRejected', { name: reg.studentName }));
    if (!ok) return;
    const queue = groups.pending;
    const next = queue[queue.findIndex((r) => r.id === reg.id) + 1] ?? queue.find((r) => r.id !== reg.id);
    setReviewing(next ? { id: next.id, decision: 'approve' } : null);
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
          {r.priorityGroup !== 'NONE' && <span><Badge tone="info">{t(`dorm.priority.${r.priorityGroup}`)}</Badge></span>}
          {r.note && <span className="cell-sub reg-note">“{r.note}”</span>}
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
            <Button size="sm" variant="primary" icon={<Check size={14} />} disabled={busy} onClick={() => setReviewing({ id: r.id, decision: 'approve' })}>
              {t('dorm.reg.approve')}
            </Button>
            <Button size="sm" variant="outline" icon={<X size={14} />} disabled={busy} onClick={() => setReviewing({ id: r.id, decision: 'reject' })}>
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

      {reviewing && (() => {
        const reg = groups.pending.find((r) => r.id === reviewing.id);
        if (!reg) return null;
        return (
          <ReviewModal
            key={reg.id}
            registration={reg}
            position={{ index: groups.pending.indexOf(reg) + 1, total: groups.pending.length }}
            initialDecision={reviewing.decision}
            busy={busy}
            onClose={() => setReviewing(null)}
            onDecide={(decision, text) => void decide(reg, decision, text)}
          />
        );
      })()}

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
      {loading || (beds && beds.length > 0) ? (
        <div className="form-grid">
          <Select
            id="assign-bed"
            label={t('dorm.reg.bedLabel')}
            value={selected}
            disabled={loading}
            onChange={(e) => setBedId(e.target.value)}
            options={(beds ?? []).map((b) => ({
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

function ReviewModal({ registration: r, position, initialDecision, busy, onClose, onDecide }: {
  registration: RegistrationDto;
  position: { index: number; total: number };
  initialDecision: Decision;
  busy: boolean;
  onClose: () => void;
  onDecide: (decision: Decision, text: string) => void;
}) {
  const { t } = useTranslation();
  const [decision, setDecision] = useState<Decision>(initialDecision);
  const [text, setText] = useState('');
  const limit = decision === 'approve' ? 300 : 500;
  const trimmed = text.trim();
  const valid = decision === 'approve' || trimmed.length >= 3;
  const submit = () => { if (valid && !busy) onDecide(decision, trimmed); };
  const insert = (phrase: string) => setText((v) => (v.trim() ? `${v.trim().replace(/[.;,]$/, '')}. ${phrase}` : phrase).slice(0, limit));

  const chips = (kind: Decision) => (
    <div className="review__chips">
      {noteTemplates[kind].map((key) => (
        <button key={key} type="button" className="review__chip" onClick={() => insert(t(`dorm.reg.tpl.${key}`))}>
          + {t(`dorm.reg.tpl.${key}`)}
        </button>
      ))}
    </div>
  );

  return (
    <Modal
      open
      title={t('dorm.reg.reviewTitle', { index: position.index, total: position.total })}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant={decision === 'approve' ? 'primary' : 'dark'} disabled={busy || !valid} onClick={submit}>
            <Swap active={decision} views={{ approve: t('dorm.reg.confirmApprove'), reject: t('dorm.reg.confirmReject') }} />
          </Button>
        </>
      }
    >
      <div className="review">
        <div className="review__who">
          <Avatar name={r.studentName} />
          <div className="stack-col">
            <span className="cell-primary">{r.studentName}</span>
            <span className="cell-sub tabular-nums">{r.studentCode} • {r.gender ? t(`dorm.gender.${r.gender}`) : '—'} • {r.faculty ?? '—'}</span>
          </div>
        </div>
        <dl className="review__facts">
          <dt>{t('dorm.reg.colChoice')}</dt>
          <dd>{t('dorm.buildingLabel', { code: r.buildingCode })} • {t(`dorm.roomType.${r.desiredRoomType}`, { defaultValue: r.desiredRoomType })} • {r.semester}</dd>
          <dt>{t('dorm.apply.priorityShort')}</dt>
          <dd>{r.priorityGroup === 'NONE' ? t('dorm.priority.NONE') : <Badge tone="info">{t(`dorm.priority.${r.priorityGroup}`)}</Badge>}</dd>
          <dt>{t('dorm.portal.phone')}</dt><dd className="tabular-nums">{r.phone ?? '—'}</dd>
          <dt>{t('dorm.reg.colSubmitted')}</dt><dd className="tabular-nums">{formatDate(r.submittedAt)}</dd>
          {r.note && (<><dt>{t('dorm.reg.studentNote')}</dt><dd className="review__quote">“{r.note}”</dd></>)}
        </dl>

        <SegmentedTabs<Decision>
          value={decision}
          onChange={(d) => { setDecision(d); setText(''); }}
          options={[{ value: 'approve', label: t('dorm.reg.approve') }, { value: 'reject', label: t('dorm.reg.reject') }]}
        />

        <div className="ui-field">
          <label className="ui-field__label" htmlFor="review-note">
            {decision === 'approve' ? t('dorm.reg.noteLabel') : t('dorm.reg.reasonLabel')}
          </label>
          <Swap active={decision} views={{ approve: chips('approve'), reject: chips('reject') }} />
          <textarea
            id="review-note"
            className="ui-input review__note"
            rows={3}
            maxLength={limit}
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }}
          />
          <span className="review__meta">
            {decision === 'reject' && trimmed.length > 0 && trimmed.length < 3
              ? <span className="field-error">{t('dorm.reg.reasonTooShort')}</span>
              : <span>{t('dorm.reg.sendHint')}</span>}
            <span className="tabular-nums">{text.length}/{limit}</span>
          </span>
        </div>
      </div>
    </Modal>
  );
}
