import { useMemo, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BedDouble,
  Building2,
  Calendar,
  Check,
  FileText,
  Wrench,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  type BadgeTone,
} from '../components/ui';
import { localizeLabel } from '../i18n/localizeData';
import type {
  DormRegistration,
  DormRoom,
  RegistrationStatus,
} from '../types/student';
import './features.css';

export interface RegistrationsViewProps {
  registrations: DormRegistration[];
  rooms: DormRoom[];
  onApprove: (id: string, assignment?: { roomId: string; bedCode: string }) => void;
  onReject: (id: string, reason: string) => void;
  onUndo?: (id: string, assignedRoomId?: string) => void;
}

const statusToneMap: Record<RegistrationStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

interface AvailabilityInfo {
  kind: 'available' | 'maintenance' | 'full';
  freeBeds: number;
  matchingRooms: DormRoom[];
}

function getRoomAvailability(
  reg: DormRegistration,
  rooms: DormRoom[],
): AvailabilityInfo {
  const prefTypeUpper = reg.roomType.toUpperCase();
  const sameBuilding = rooms.filter((r) => r.building === reg.preferredBuilding);
  const exactType = sameBuilding.filter((r) => {
    const rt = r.roomType.toUpperCase();
    if (prefTypeUpper.includes('DỊCH VỤ')) return rt.includes('DỊCH VỤ');
    if (prefTypeUpper.includes('MÁY LẠNH')) return rt.includes('MÁY LẠNH');
    return rt.includes('TIÊU CHUẨN');
  });

  const pool = exactType.length > 0 ? exactType : sameBuilding;
  const availableRooms = pool.filter(
    (r) => r.status === 'available' && r.occupied < r.capacity,
  );
  const freeBeds = availableRooms.reduce(
    (sum, r) => sum + Math.max(0, r.capacity - r.occupied),
    0,
  );

  if (freeBeds > 0) {
    return { kind: 'available', freeBeds, matchingRooms: availableRooms };
  }

  if (pool.length > 0 && pool.every((r) => r.status === 'maintenance')) {
    return { kind: 'maintenance', freeBeds: 0, matchingRooms: [] };
  }

  return { kind: 'full', freeBeds: 0, matchingRooms: [] };
}

export function RegistrationsView({
  registrations,
  rooms,
  onApprove,
  onReject,
  onUndo,
}: RegistrationsViewProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const [tbodyRef] = useAutoAnimate<HTMLTableSectionElement>({ duration: 220 });

  const [filter, setFilter] = useState<'all' | RegistrationStatus>('all');
  const [detailTarget, setDetailTarget] = useState<DormRegistration | null>(null);

  // Approve & Assign Bed Modal state
  const [approveTarget, setApproveTarget] = useState<DormRegistration | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [selectedBedCode, setSelectedBedCode] = useState('G-03');

  // Smart Reject Modal state
  const [rejectTarget, setRejectTarget] = useState<DormRegistration | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const quickRejectReasons = useMemo(
    () => [
      t('registrations.quickReasonMaintenance'),
      t('registrations.quickReasonFull'),
      t('registrations.quickReasonMissingInfo'),
    ],
    [t],
  );

  const counts = useMemo(
    () => ({
      all: registrations.length,
      pending: registrations.filter((r) => r.status === 'pending').length,
      approved: registrations.filter((r) => r.status === 'approved').length,
      rejected: registrations.filter((r) => r.status === 'rejected').length,
    }),
    [registrations],
  );

  const visible = useMemo(
    () =>
      registrations.filter(
        (item) => filter === 'all' || item.status === filter,
      ),
    [registrations, filter],
  );

  const allAvailableRooms = useMemo(
    () =>
      rooms.filter((r) => r.status === 'available' && r.occupied < r.capacity),
    [rooms],
  );

  const openApproveModal = (reg: DormRegistration) => {
    const avail = getRoomAvailability(reg, rooms);
    const preferredRoom = avail.matchingRooms[0] ?? allAvailableRooms[0];
    setApproveTarget(reg);
    setSelectedRoomId(preferredRoom?.id ?? '');
    setSelectedBedCode(
      preferredRoom
        ? `G-0${Math.min(preferredRoom.capacity, preferredRoom.occupied + 1)}`
        : 'G-01',
    );
  };

  const handleConfirmApprove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;

    const assignedRoomId = selectedRoomId || undefined;
    const assignedRoom = rooms.find((r) => r.id === assignedRoomId);

    onApprove(
      approveTarget.id,
      assignedRoomId
        ? { roomId: assignedRoomId, bedCode: selectedBedCode }
        : undefined,
    );

    const regSnapshot = approveTarget;
    toast.success(
      assignedRoom
        ? t('registrations.toastApprovedWithRoom', {
            name: regSnapshot.studentName,
            room: `${assignedRoom.roomCode} (${selectedBedCode})`,
          })
        : t('registrations.toastApproved', { name: regSnapshot.studentName }),
      {
        duration: 5000,
        action: onUndo
          ? {
              label: t('registrations.undo'),
              onClick: () => {
                onUndo(regSnapshot.id, assignedRoomId);
                toast.info(
                  t('registrations.toastUndone', {
                    name: regSnapshot.studentName,
                  }),
                );
              },
            }
          : undefined,
      },
    );

    setApproveTarget(null);
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError(t('common.errRequired'));
      return;
    }
    setRejectError(null);
    const regSnapshot = rejectTarget;
    const cleanReason = rejectReason.trim();

    onReject(regSnapshot.id, cleanReason);

    toast.warning(
      t('registrations.toastRejected', { name: regSnapshot.studentName }),
      {
        duration: 5000,
        action: onUndo
          ? {
              label: t('registrations.undo'),
              onClick: () => {
                onUndo(regSnapshot.id);
                toast.info(
                  t('registrations.toastUndone', {
                    name: regSnapshot.studentName,
                  }),
                );
              },
            }
          : undefined,
      },
    );

    setRejectReason('');
    setRejectTarget(null);
  };

  const selectedRoomObj = rooms.find((r) => r.id === selectedRoomId);
  const bedOptionsForSelectedRoom = useMemo(() => {
    if (!selectedRoomObj) return [{ value: 'G-01', label: 'G-01' }];
    const opts: { value: string; label: string }[] = [];
    for (let i = selectedRoomObj.occupied; i < selectedRoomObj.capacity; i++) {
      const code = `G-0${i + 1}`;
      opts.push({ value: code, label: `${t('residents.bedPrefix')} ${code}` });
    }
    return opts.length > 0 ? opts : [{ value: 'G-01', label: 'G-01' }];
  }, [selectedRoomObj, t]);

  return (
    <>
      <div className="section-head section-head--flush room-toolbar">
        <SegmentedTabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `${t('registrations.all')} (${counts.all})` },
            {
              value: 'pending',
              label: `${t('registrations.pending')} (${counts.pending})`,
            },
            {
              value: 'approved',
              label: `${t('registrations.approved')} (${counts.approved})`,
            },
            {
              value: 'rejected',
              label: `${t('registrations.rejected')} (${counts.rejected})`,
            },
          ]}
        />
      </div>

      <Card className="ui-table-card">
        <div className="ui-table-scroll">
          <table className="ui-table ui-table--title">
            <thead>
              <tr>
                <th>{t('registrations.colStudent')}</th>
                <th>{t('registrations.colPreference')}</th>
                <th>{t('registrations.colDate')}</th>
                <th>{t('registrations.colStatus')}</th>
                <th style={{ textAlign: 'right' }}>{t('registrations.colAction')}</th>
              </tr>
            </thead>
            <tbody ref={tbodyRef}>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 36 }}>
                    <span className="cell-sub">{t('common.empty')}</span>
                  </td>
                </tr>
              ) : (
                visible.map((reg) => {
                  const avail = getRoomAvailability(reg, rooms);
                  return (
                    <tr key={reg.id}>
                      <td>
                        <div className="stack-row">
                          <Avatar name={reg.studentName} />
                          <div className="stack-col">
                            <button
                              type="button"
                              className="resident-name-btn"
                              onClick={() => setDetailTarget(reg)}
                            >
                              {reg.studentName}
                            </button>
                            <span className="cell-sub tabular-nums">
                              {reg.studentCode}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="stack-col" style={{ gap: 5 }}>
                          <div className="reg-pref-top">
                            <Badge tone="indigo" variant="chip">
                              <Building2 size={11} />
                              {localizeLabel(reg.preferredBuilding, lang)}
                            </Badge>
                            <span className="cell-primary">
                              {localizeLabel(reg.roomType, lang)}
                            </span>
                          </div>

                          <span
                            className={`reg-availability reg-availability--${avail.kind}`}
                          >
                            {avail.kind === 'available' && (
                              <>
                                <span className="status-dot status-dot--success" />
                                <span className="tabular-nums">
                                  {t('registrations.availFreeBeds', {
                                    count: avail.freeBeds,
                                  })}
                                </span>
                              </>
                            )}
                            {avail.kind === 'maintenance' && (
                              <>
                                <Wrench size={11} />
                                <span>{t('registrations.availMaintenance')}</span>
                              </>
                            )}
                            {avail.kind === 'full' && (
                              <>
                                <span className="status-dot status-dot--danger" />
                                <span>{t('registrations.availFull')}</span>
                              </>
                            )}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span className="reg-date-cell tabular-nums">
                          <Calendar size={13} />
                          {reg.submittedAt}
                        </span>
                      </td>

                      <td>
                        <div className="stack-col" style={{ gap: 6 }}>
                          <Badge tone={statusToneMap[reg.status]}>
                            <span
                              className={`status-dot status-dot--${statusToneMap[reg.status]}`}
                            />
                            {t(`registrationStatus.${reg.status}`)}
                          </Badge>
                          {reg.rejectReason && (
                            <span
                              className="reg-reject-note"
                              title={localizeLabel(reg.rejectReason, lang)}
                            >
                              <AlertCircle size={13} />
                              <span>{localizeLabel(reg.rejectReason, lang)}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        {reg.status === 'pending' ? (
                          <div
                            className="toolbar-actions"
                            style={{ justifyContent: 'flex-end' }}
                          >
                            <Button
                              size="sm"
                              icon={<Check size={14} />}
                              onClick={() => openApproveModal(reg)}
                            >
                              {t('registrations.approve')}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              icon={<X size={14} />}
                              onClick={() => {
                                setRejectReason('');
                                setRejectTarget(reg);
                              }}
                            >
                              {t('registrations.reject')}
                            </Button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="text-link-btn"
                            onClick={() => setDetailTarget(reg)}
                          >
                            {t('common.view')}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Approve & Assign Bed Modal */}
      <Modal
        open={Boolean(approveTarget)}
        title={t('registrations.approveModalTitle')}
        onClose={() => setApproveTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setApproveTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="approve-reg-form"
              icon={<Check size={15} />}
            >
              {t('registrations.confirmApproveAssign')}
            </Button>
          </>
        }
      >
        {approveTarget && (
          <form
            id="approve-reg-form"
            className="form-grid"
            onSubmit={handleConfirmApprove}
          >
            <div className="drawer-summary-box">
              <Avatar name={approveTarget.studentName} size="md" />
              <div className="stack-col">
                <span className="cell-primary">
                  {approveTarget.studentName} ({approveTarget.studentCode})
                </span>
                <span className="cell-sub">
                  {localizeLabel(approveTarget.preferredBuilding, lang)} •{' '}
                  {localizeLabel(approveTarget.roomType, lang)}
                </span>
              </div>
            </div>

            {allAvailableRooms.length > 0 ? (
              <div className="settings-grid-2">
                <Select
                  id="approve-room"
                  label={t('registrations.selectAvailableRoom')}
                  value={selectedRoomId}
                  onChange={(e) => {
                    const nextRoom = rooms.find((r) => r.id === e.target.value);
                    setSelectedRoomId(e.target.value);
                    if (nextRoom) {
                      setSelectedBedCode(
                        `G-0${Math.min(nextRoom.capacity, nextRoom.occupied + 1)}`,
                      );
                    }
                  }}
                  options={allAvailableRooms.map((r) => ({
                    value: r.id,
                    label: `${localizeLabel(r.building, lang)} • ${localizeLabel(r.roomCode, lang)} (${r.capacity - r.occupied}/${r.capacity} ${t('residents.freeBedsShort')})`,
                  }))}
                />
                <Select
                  id="approve-bed"
                  label={t('residents.fieldBed')}
                  value={selectedBedCode}
                  onChange={(e) => setSelectedBedCode(e.target.value)}
                  options={bedOptionsForSelectedRoom}
                />
              </div>
            ) : (
              <Badge tone="warning">{t('registrations.noAvailableRoomNote')}</Badge>
            )}
          </form>
        )}
      </Modal>

      {/* Smart Reject Modal with Quick Reason Chips */}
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
        <form id="reject-reg-form" className="form-grid" noValidate onSubmit={handleConfirmReject}>
          <div className="stack-col" style={{ gap: 8 }}>
            <span className="ui-field__label">{t('registrations.quickReasonTitle')}</span>
            <div className="quick-reason-chips">
              {quickRejectReasons.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  className={`quick-reason-chip ${rejectReason === reason ? 'quick-reason-chip--active' : ''}`}
                  onClick={() => {
                    setRejectReason(reason);
                    setRejectError(null);
                  }}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <div className="stack-col">
            <Input
              id="reject-reason"
              label={t('registrations.rejectReasonLabel')}
              placeholder={t('registrations.rejectReasonPlaceholder')}
              value={rejectReason}
              onChange={(e) => {
                setRejectReason(e.target.value);
                if (rejectError) setRejectError(null);
              }}
            />
            {rejectError && <span className="field-error">{rejectError}</span>}
          </div>
        </form>
      </Modal>

      {/* Slide-over Drawer: Registration Details */}
      <AnimatePresence>
        {detailTarget && (
          <motion.div
            key="reg-detail-drawer"
            className="ui-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setDetailTarget(null)}
          >
            <motion.aside
              className="ui-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ui-drawer__header">
                <div className="stack-row">
                  <Avatar name={detailTarget.studentName} size="md" />
                  <div className="stack-col">
                    <h3 className="ui-modal__title">{detailTarget.studentName}</h3>
                    <span className="cell-sub tabular-nums">
                      {detailTarget.studentCode}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDetailTarget(null)}
                  aria-label={t('common.close')}
                >
                  <X size={16} />
                </Button>
              </div>

              <div className="ui-drawer__body">
                <Badge tone={statusToneMap[detailTarget.status]}>
                  <span
                    className={`status-dot status-dot--${statusToneMap[detailTarget.status]}`}
                  />
                  {t(`registrationStatus.${detailTarget.status}`)}
                </Badge>

                <div className="drawer-info-card">
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <Building2 size={14} /> {t('rooms.fieldBuilding')}
                    </span>
                    <span className="cell-primary">
                      {localizeLabel(detailTarget.preferredBuilding, lang)}
                    </span>
                  </div>
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <BedDouble size={14} /> {t('rooms.fieldRoomType')}
                    </span>
                    <span className="cell-primary">
                      {localizeLabel(detailTarget.roomType, lang)}
                    </span>
                  </div>
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <Calendar size={14} /> {t('registrations.semesterLabel')}
                    </span>
                    <span className="cell-primary">
                      {localizeLabel('HK1 • 2026–2027', lang)}
                    </span>
                  </div>
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <FileText size={14} /> {t('registrations.colDate')}
                    </span>
                    <span className="cell-primary tabular-nums">
                      {detailTarget.submittedAt}
                    </span>
                  </div>
                </div>

                {detailTarget.rejectReason && (
                  <div className="reg-reject-box">
                    <span className="ui-field__label">
                      {t('registrations.rejectReasonLabel')}
                    </span>
                    <span className="cell-primary">{detailTarget.rejectReason}</span>
                  </div>
                )}

                <div className="ui-drawer__footer">
                  <Button variant="outline" onClick={() => setDetailTarget(null)}>
                    {t('common.close')}
                  </Button>
                  {detailTarget.status === 'pending' && (
                    <>
                      <Button
                        variant="outline"
                        icon={<X size={14} />}
                        onClick={() => {
                          const target = detailTarget;
                          setDetailTarget(null);
                          setRejectReason('');
                          setRejectTarget(target);
                        }}
                      >
                        {t('registrations.reject')}
                      </Button>
                      <Button
                        icon={<Check size={14} />}
                        onClick={() => {
                          const target = detailTarget;
                          setDetailTarget(null);
                          openApproveModal(target);
                        }}
                      >
                        {t('registrations.approve')}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
