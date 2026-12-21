import { useMemo, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  CheckCircle2,
  Flame,
  Plus,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { USER_ROLES } from '@opossibim/shared';
import { toast } from 'sonner';
import { useAuth } from '../context/authHelpers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  type BadgeTone,
} from '../components/ui';
import { localizeLabel } from '../i18n/localizeData';
import type {
  DormRoom,
  MaintenancePriority,
  MaintenanceStatus,
  MaintenanceTicket,
  Resident,
} from '../types/dorm';
import './features.css';

export interface MaintenanceViewProps {
  tickets: MaintenanceTicket[];
  rooms: DormRoom[];
  residents?: Resident[];
  onCreateTicket: (
    ticket: Omit<MaintenanceTicket, 'id' | 'ticketCode' | 'createdAt' | 'status'>,
  ) => void;
  onAssignTicket: (id: string, technician: string, assignNote?: string) => void;
  onCompleteTicket: (id: string, resolutionNote: string, repairCost?: number) => void;
}

type StatusFilter = 'all' | 'new' | 'in_progress' | 'completed';

const ticketToneMap: Record<MaintenanceStatus, BadgeTone> = {
  new: 'danger',
  assigned: 'info',
  in_progress: 'warning',
  completed: 'success',
};

const priorityToneMap: Record<MaintenancePriority, BadgeTone> = {
  urgent: 'danger',
  medium: 'warning',
  low: 'neutral',
};

/** Equipment found in a room, grouped by the trade that repairs it. */
const EQUIPMENT: Record<string, string[]> = {
  'Điện': ['Bóng đèn', 'Đèn LED học tập', 'Quạt trần', 'Ổ cắm'],
  'Nước': ['Vòi sen', 'Vòi lavabo', 'Bồn cầu', 'Đường ống thoát nước'],
  'Máy lạnh': ['Máy lạnh'],
  'Nội thất': ['Giường tầng', 'Tủ đồ', 'Bàn ghế', 'Khóa cửa'],
};
const CATEGORIES = Object.keys(EQUIPMENT);

const TECHNICIANS = [
  'Lê Văn Hùng (KTV Điện - Lạnh)',
  'Trần Minh Tâm (KTV Điện - Nước)',
  'Phạm Quang Vinh (KTV Nội thất)',
];

/** The technician whose trade matches the category is offered first. */
const TECHNICIAN_BY_CATEGORY: Record<string, string> = {
  'Điện': TECHNICIANS[0],
  'Máy lạnh': TECHNICIANS[0],
  'Nước': TECHNICIANS[1],
  'Nội thất': TECHNICIANS[2],
};

const STATUS_ORDER: Record<MaintenanceStatus, number> = {
  new: 0,
  assigned: 1,
  in_progress: 1,
  completed: 2,
};
const PRIORITY_ORDER: Record<MaintenancePriority, number> = { urgent: 0, medium: 1, low: 2 };

/** createdAt is dd/mm/yyyy; turn it into a sortable yyyymmdd key. */
const dayKey = (date: string) => date.split('/').reverse().join('');

export function MaintenanceView({
  tickets,
  rooms,
  residents = [],
  onCreateTicket,
  onAssignTicket,
  onCompleteTicket,
}: MaintenanceViewProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const [tbodyRef] = useAutoAnimate<HTMLTableSectionElement>({ duration: 220 });

  const isAdmin = user?.role === USER_ROLES.ADMIN;
  const isTechnician = user?.role === USER_ROLES.TECHNICIAN;
  const isStudent = user?.role === USER_ROLES.STUDENT;

  const myStudentResident = useMemo(() => {
    if (!isStudent || !user) return undefined;
    return residents.find(
      (r) =>
        r.stayStatus === 'staying' &&
        user.studentCode && r.studentCode === user.studentCode,
    );
  }, [isStudent, user, residents]);

  const studentRoomCode = myStudentResident?.roomCode ?? '';
  const managerName = user?.fullName ?? t('maintenance.reporterManager');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Create ticket
  const [createOpen, setCreateOpen] = useState(false);
  const [roomCode, setRoomCode] = useState(studentRoomCode || 'A-101');
  const [reportedBy, setReportedBy] = useState(managerName);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [equipment, setEquipment] = useState(EQUIPMENT[CATEGORIES[0]][0]);
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<MaintenancePriority>('medium');
  const [descriptionError, setDescriptionError] = useState<string | null>(null);

  // Assign technician
  const [assignTarget, setAssignTarget] = useState<MaintenanceTicket | null>(null);
  const [selectedTech, setSelectedTech] = useState(TECHNICIANS[0]);
  const [assignNote, setAssignNote] = useState('');

  // Complete / acceptance
  const [completeTarget, setCompleteTarget] = useState<MaintenanceTicket | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [repairCost, setRepairCost] = useState('0');
  const [completeError, setCompleteError] = useState<string | null>(null);

  const scopedTickets = useMemo(() => {
    if (!isStudent) return tickets;
    return tickets.filter(ticket => user && ticket.ownerUserId === user.id);
  }, [tickets, isStudent, user]);

  const counts = useMemo(
    () => ({
      all: scopedTickets.length,
      new: scopedTickets.filter((tk) => tk.status === 'new').length,
      in_progress: scopedTickets.filter(
        (tk) => tk.status === 'in_progress' || tk.status === 'assigned',
      ).length,
      completed: scopedTickets.filter((tk) => tk.status === 'completed').length,
    }),
    [scopedTickets],
  );

  // Tickets that still need action come first; urgent ones lead each group.
  const visibleTickets = useMemo(() => {
    return scopedTickets
      .filter((tk) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'in_progress') {
          return tk.status === 'in_progress' || tk.status === 'assigned';
        }
        return tk.status === statusFilter;
      })
      .sort((a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
        || PRIORITY_ORDER[a.priority ?? 'medium'] - PRIORITY_ORDER[b.priority ?? 'medium']
        || dayKey(b.createdAt).localeCompare(dayKey(a.createdAt)));
  }, [scopedTickets, statusFilter]);

  const roomOptions = useMemo(() => {
    const codes = Array.from(
      new Set(rooms.map((r) => r.roomCode.replace(/^Phòng\s+/i, '').trim())),
    );
    return codes.map((code) => ({
      value: code,
      label: `${t('maintenance.fieldRoom')} ${code}`,
    }));
  }, [rooms, t]);

  // A manager logs either their own report or one a resident of that room phoned in.
  const reporterOptions = useMemo(() => [
    { value: managerName, label: `${managerName} · ${t('maintenance.reporterManager')}` },
    ...residents
      .filter((r) => r.stayStatus === 'staying' && r.roomCode === roomCode)
      .map((r) => ({ value: r.name, label: `${r.name} · ${r.bedCode}` })),
  ], [residents, roomCode, managerName, t]);

  const openCreate = () => {
    setReportedBy(managerName);
    setDescriptionError(null);
    setCreateOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      setDescriptionError(t('common.errRequired'));
      return;
    }
    const effectiveRoom = isStudent ? studentRoomCode : roomCode;
    const effectiveReporter = isStudent ? (user?.fullName ?? '') : reportedBy;
    onCreateTicket({
      roomCode: effectiveRoom,
      reportedBy: effectiveReporter,
      category,
      equipment,
      description: description.trim(),
      priority,
    });
    toast.success(
      t('maintenance.toastCreated', {
        equipment: localizeLabel(equipment, lang),
        room: effectiveRoom,
      }),
    );
    setDescription('');
    setPriority('medium');
    setCreateOpen(false);
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget) return;
    onAssignTicket(assignTarget.id, selectedTech, assignNote.trim());
    toast.success(
      t('maintenance.toastAssigned', {
        code: assignTarget.ticketCode,
        tech: localizeLabel(selectedTech, lang),
      }),
    );
    setAssignNote('');
    setAssignTarget(null);
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    if (!resolutionNote.trim()) {
      setCompleteError(t('common.errRequired'));
      return;
    }
    setCompleteError(null);
    const costNum = Math.max(0, Number(repairCost) || 0);
    onCompleteTicket(completeTarget.id, resolutionNote.trim(), costNum);
    toast.success(
      t('maintenance.toastCompleted', { code: completeTarget.ticketCode }),
    );
    setResolutionNote('');
    setRepairCost('0');
    setCompleteTarget(null);
  };

  if (isStudent && !studentRoomCode) {
    return (
      <EmptyState
        title={t('studentPortal.noRoomMaintenanceTitle')}
        description={t('studentPortal.noRoomMaintenanceDesc')}
      />
    );
  }

  return (
    <>
      <div className="section-head section-head--flush room-toolbar">
        <SegmentedTabs
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: `${t('rooms.all')} (${counts.all})` },
            {
              value: 'new',
              label: `${t('maintenanceStatus.new')} (${counts.new})`,
            },
            {
              value: 'in_progress',
              label: `${t('maintenanceStatus.in_progress')} (${counts.in_progress})`,
            },
            {
              value: 'completed',
              label: `${t('maintenanceStatus.completed')} (${counts.completed})`,
            },
          ]}
        />

        {!isTechnician && (
          <Button icon={<Plus size={15} />} onClick={openCreate}>
            {t('maintenance.createTicket')}
          </Button>
        )}
      </div>

      <Card className="ui-table-card">
        <div className="ui-table-scroll">
          <table className="ui-table ui-table--title">
            <thead>
              <tr>
                <th>{t('maintenance.colTicket')}</th>
                <th>{t('maintenance.colEquipment')}</th>
                <th>{t('maintenance.colTechnician')}</th>
                <th>{t('maintenance.colStatus')}</th>
                <th className="maint-end">
                  {isStudent ? t('maintenance.colTracking') : t('maintenance.colAction')}
                </th>
              </tr>
            </thead>
            <tbody ref={tbodyRef}>
              {visibleTickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="maint-empty">
                    <span className="cell-sub">{t('common.empty')}</span>
                  </td>
                </tr>
              ) : (
                visibleTickets.map((tk) => {
                  const prio: MaintenancePriority = tk.priority ?? 'medium';
                  return (
                    <tr key={tk.id}>
                      <td>
                        <div className="maint-cell">
                          <div className="reg-pref-top">
                            <span className="cell-primary tabular-nums">
                              {tk.ticketCode}
                            </span>
                            <Badge tone={priorityToneMap[prio]} variant="chip">
                              {prio === 'urgent' && <Flame size={11} />}
                              {t(`maintenancePriority.${prio}`)}
                            </Badge>
                          </div>
                          <span className="cell-sub tabular-nums">
                            {t('maintenance.fieldRoom')} {tk.roomCode} · {tk.createdAt}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="maint-cell">
                          <div className="reg-pref-top">
                            <span className="cell-primary">
                              {localizeLabel(tk.equipment, lang)}
                            </span>
                            {tk.category && (
                              <span className="amenity-tag">
                                {localizeLabel(tk.category, lang)}
                              </span>
                            )}
                          </div>
                          <span className="cell-sub">
                            {localizeLabel(tk.description, lang)}
                          </span>
                          {tk.assignNote && tk.status !== 'completed' && (
                            <span className="maint-note maint-note--assign">
                              {t('maintenance.assignNotePrefix')}:{' '}
                              {localizeLabel(tk.assignNote, lang)}
                            </span>
                          )}
                          {tk.resolutionNote && (
                            <span className="maint-note maint-note--done">
                              <CheckCircle2 size={12} />
                              <span>
                                {t('maintenance.resultPrefix')}:{' '}
                                {localizeLabel(tk.resolutionNote, lang)}
                                {tk.repairCost
                                  ? ` (${tk.repairCost.toLocaleString('vi-VN')}đ)`
                                  : ''}
                              </span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <span className="cell-sub">
                          {tk.technician
                            ? localizeLabel(tk.technician, lang)
                            : t('maintenance.unassigned')}
                        </span>
                      </td>

                      <td>
                        <Badge tone={ticketToneMap[tk.status]}>
                          <span
                            className={`status-dot status-dot--${ticketToneMap[tk.status]}`}
                          />
                          {t(`maintenanceStatus.${tk.status}`)}
                        </Badge>
                      </td>

                      <td className="maint-end">
                        {isStudent ? (
                          <div className="student-stepper" aria-label={t('maintenance.colTracking')}>
                            <span className="student-stepper__step student-stepper__step--done">
                              1. {t('maintenance.stepReceived')}
                            </span>
                            <span className="student-stepper__sep">→</span>
                            <span
                              className={`student-stepper__step ${
                                tk.status === 'in_progress' || tk.status === 'assigned'
                                  ? 'student-stepper__step--active'
                                  : tk.status === 'completed'
                                    ? 'student-stepper__step--done'
                                    : ''
                              }`}
                            >
                              2. {t('maintenance.stepFixing')}
                            </span>
                            <span className="student-stepper__sep">→</span>
                            <span
                              className={`student-stepper__step ${
                                tk.status === 'completed'
                                  ? 'student-stepper__step--done'
                                  : ''
                              }`}
                            >
                              3. {t('maintenance.stepDone')}
                            </span>
                          </div>
                        ) : tk.status === 'completed' ? (
                          <span className="cell-sub">—</span>
                        ) : tk.status === 'new' ? (
                          isAdmin ? (
                            <Button
                              size="sm"
                              variant="outline"
                              icon={<UserCheck size={14} />}
                              onClick={() => {
                                setSelectedTech(
                                  TECHNICIAN_BY_CATEGORY[tk.category ?? ''] ?? TECHNICIANS[0],
                                );
                                setAssignNote('');
                                setAssignTarget(tk);
                              }}
                            >
                              {t('maintenance.assignBtn')}
                            </Button>
                          ) : (
                            <span className="cell-sub">{t('maintenance.waitingAdminAssign')}</span>
                          )
                        ) : (
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<Wrench size={14} />}
                            onClick={() => {
                              setResolutionNote('');
                              setRepairCost('0');
                              setCompleteError(null);
                              setCompleteTarget(tk);
                            }}
                          >
                            {t('maintenance.completeBtn')}
                          </Button>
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

      <Modal
        open={Boolean(assignTarget)}
        title={
          assignTarget
            ? `${t('maintenance.assignModalTitle')} · ${assignTarget.ticketCode}`
            : ''
        }
        onClose={() => setAssignTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="assign-tech-form"
              icon={<UserCheck size={14} />}
            >
              {t('maintenance.confirmAssignBtn')}
            </Button>
          </>
        }
      >
        <form id="assign-tech-form" className="form-grid" onSubmit={handleAssignSubmit}>
          {assignTarget && (
            <p className="maint-summary">
              {localizeLabel(assignTarget.equipment, lang)} · {t('maintenance.fieldRoom')}{' '}
              {assignTarget.roomCode}
              <span className="cell-sub">{localizeLabel(assignTarget.description, lang)}</span>
            </p>
          )}
          <Select
            id="assign-tech-select"
            label={t('maintenance.colTechnician')}
            value={selectedTech}
            onChange={(e) => setSelectedTech(e.target.value)}
            options={TECHNICIANS.map((tech) => ({
              value: tech,
              label: localizeLabel(tech, lang),
            }))}
          />
          <Input
            id="assign-tech-note"
            label={t('maintenance.fieldAssignNote')}
            value={assignNote}
            onChange={(e) => setAssignNote(e.target.value)}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(completeTarget)}
        title={
          completeTarget
            ? `${t('maintenance.completeModalTitle')} · ${completeTarget.ticketCode}`
            : ''
        }
        onClose={() => setCompleteTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCompleteTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              form="complete-ticket-form"
              icon={<CheckCircle2 size={14} />}
            >
              {t('maintenance.confirmCompleteBtn')}
            </Button>
          </>
        }
      >
        <form
          id="complete-ticket-form"
          className="form-grid"
          noValidate
          onSubmit={handleCompleteSubmit}
        >
          {completeTarget && (
            <p className="maint-summary">
              {localizeLabel(completeTarget.equipment, lang)} · {t('maintenance.fieldRoom')}{' '}
              {completeTarget.roomCode}
              <span className="cell-sub">{localizeLabel(completeTarget.description, lang)}</span>
            </p>
          )}
          <div className="stack-col">
            <Input
              id="complete-result"
              label={t('maintenance.fieldResolution')}
              value={resolutionNote}
              onChange={(e) => {
                setResolutionNote(e.target.value);
                if (completeError) setCompleteError(null);
              }}
            />
            {completeError && <span className="field-error">{completeError}</span>}
          </div>
          <Input
            id="complete-cost"
            type="number"
            min={0}
            step={10000}
            label={t('maintenance.fieldRepairCost')}
            value={repairCost}
            onChange={(e) => setRepairCost(e.target.value)}
          />
        </form>
      </Modal>

      <Modal
        open={createOpen}
        title={
          isStudent
            ? t('maintenance.modalCreateTitleRoom', { room: studentRoomCode })
            : t('maintenance.modalCreateTitle')
        }
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="create-ticket-form">
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="create-ticket-form" className="form-grid" noValidate onSubmit={handleCreateSubmit}>
          {!isStudent && (
            <div className="settings-grid-2">
              <Select
                id="tk-room"
                label={t('maintenance.fieldRoom')}
                value={roomCode}
                onChange={(e) => {
                  setRoomCode(e.target.value);
                  setReportedBy(managerName);
                }}
                options={roomOptions}
              />
              <Select
                id="tk-reporter"
                label={t('maintenance.fieldReporter')}
                value={reportedBy}
                onChange={(e) => setReportedBy(e.target.value)}
                options={reporterOptions}
              />
            </div>
          )}
          <div className="settings-grid-2">
            <Select
              id="tk-category"
              label={t('maintenance.fieldCategory')}
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setEquipment(EQUIPMENT[e.target.value][0]);
              }}
              options={CATEGORIES.map((c) => ({
                value: c,
                label: localizeLabel(c, lang),
              }))}
            />
            <Select
              id="tk-equipment"
              label={t('maintenance.fieldEquipment')}
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
              options={EQUIPMENT[category].map((item) => ({
                value: item,
                label: localizeLabel(item, lang),
              }))}
            />
          </div>
          <div className="ui-field">
            <span className="ui-field__label">{t('maintenance.fieldPriority')}</span>
            <SegmentedTabs
              value={priority}
              onChange={setPriority}
              options={[
                { value: 'low', label: t('maintenancePriority.low') },
                { value: 'medium', label: t('maintenancePriority.medium') },
                { value: 'urgent', label: t('maintenancePriority.urgent') },
              ]}
            />
          </div>
          <div className="stack-col">
            <Input
              id="tk-desc"
              label={t('maintenance.fieldDescription')}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (descriptionError) setDescriptionError(null);
              }}
            />
            {descriptionError && <span className="field-error">{descriptionError}</span>}
          </div>
        </form>
      </Modal>
    </>
  );
}
