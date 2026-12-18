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
} from '../types/student';
import './features.css';

export interface AttendanceViewProps {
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

const TECHNICIANS = [
  'Lê Văn Hùng (KTV Điện - Lạnh)',
  'Trần Minh Tâm (KTV Điện - Nước)',
  'Phạm Quang Vinh (KTV Nội thất)',
];

const EQUIPMENT_CATEGORIES = ['Điện', 'Nước', 'Máy lạnh', 'Nội thất'];

export function AttendanceView({
  tickets,
  rooms,
  residents = [],
  onCreateTicket,
  onAssignTicket,
  onCompleteTicket,
}: AttendanceViewProps) {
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

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Create Ticket Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [roomCode, setRoomCode] = useState(studentRoomCode || 'A-101');
  const [reportedBy, setReportedBy] = useState(user?.fullName ?? 'Nguyễn Minh Anh');
  const [category, setCategory] = useState('Điện');
  const [equipment, setEquipment] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<MaintenancePriority>('medium');

  // Assign Technician Modal
  const [assignTarget, setAssignTarget] = useState<MaintenanceTicket | null>(null);
  const [selectedTech, setSelectedTech] = useState(TECHNICIANS[0]);
  const [assignNote, setAssignNote] = useState('');

  // Complete / Acceptance Modal
  const [completeTarget, setCompleteTarget] = useState<MaintenanceTicket | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [repairCost, setRepairCost] = useState('0');
  const [ticketErrors, setTicketErrors] = useState<Record<string, string>>({});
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

  const visibleTickets = useMemo(() => {
    return scopedTickets.filter((tk) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'in_progress') {
        return tk.status === 'in_progress' || tk.status === 'assigned';
      }
      return tk.status === statusFilter;
    });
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

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!isStudent && !reportedBy.trim()) {
      errs.reportedBy = t('common.errRequired');
    }
    if (!equipment.trim()) {
      errs.equipment = t('common.errRequired');
    }
    if (!description.trim()) {
      errs.description = t('common.errRequired');
    }
    if (Object.keys(errs).length > 0) {
      setTicketErrors(errs);
      return;
    }
    setTicketErrors({});
    const effectiveRoom = isStudent ? studentRoomCode : roomCode.trim();
    const effectiveReporter = isStudent
      ? (user?.fullName ?? 'Sinh viên')
      : reportedBy.trim() || 'Ban quản lý KTX';
    onCreateTicket({
      roomCode: effectiveRoom,
      reportedBy: effectiveReporter,
      category,
      equipment: equipment.trim(),
      description: description.trim(),
      priority,
    });
    toast.success(
      t('maintenance.toastCreated', {
        equipment: equipment.trim(),
        room: effectiveRoom,
      }),
    );
    setEquipment('');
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
        tech: selectedTech,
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
          <Button icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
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
                <th style={{ textAlign: 'right' }}>
                  {isStudent ? t('maintenance.colTracking') : t('maintenance.colAction')}
                </th>
              </tr>
            </thead>
            <tbody ref={tbodyRef}>
              {visibleTickets.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 36 }}>
                    <span className="cell-sub">{t('common.empty')}</span>
                  </td>
                </tr>
              ) : (
                visibleTickets.map((tk) => {
                  const prio: MaintenancePriority = tk.priority ?? 'medium';
                  if (isStudent && !studentRoomCode) {
    return (
      <EmptyState
        title={t('studentPortal.noRoomMaintenanceTitle')}
        description={t('studentPortal.noRoomMaintenanceDesc')}
      />
    );
  }

  return (
                    <tr key={tk.id}>
                      <td>
                        <div className="stack-col" style={{ gap: 5 }}>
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
                            {t('maintenance.fieldRoom')} {tk.roomCode} • {tk.createdAt}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="stack-col" style={{ gap: 4 }}>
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

                      <td style={{ textAlign: 'right' }}>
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
                                setSelectedTech(TECHNICIANS[0]);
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

      {/* Modal: Assign Technician */}
      <Modal
        open={Boolean(assignTarget)}
        title={
          assignTarget
            ? `${t('maintenance.assignModalTitle')} — ${assignTarget.ticketCode}`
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
            placeholder={t('maintenance.fieldAssignNotePlaceholder')}
            value={assignNote}
            onChange={(e) => setAssignNote(e.target.value)}
          />
        </form>
      </Modal>

      {/* Modal: Complete / Acceptance */}
      <Modal
        open={Boolean(completeTarget)}
        title={
          completeTarget
            ? `${t('maintenance.completeModalTitle')} — ${completeTarget.ticketCode}`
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
          <div className="stack-col">
            <Input
              id="complete-result"
              label={t('maintenance.fieldResolution')}
              placeholder={t('maintenance.fieldResolutionPlaceholder')}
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

      {/* Modal: Create Ticket */}
      <Modal
        open={createOpen}
        title={t('maintenance.modalCreateTitle')}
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
          <div className="settings-grid-2">
            {isStudent ? (
              <Input
                id="tk-room"
                label={t('maintenance.fieldRoom')}
                value={`${t('maintenance.fieldRoom')} ${studentRoomCode}`}
                disabled
              />
            ) : (
              <Select
                id="tk-room"
                label={t('maintenance.fieldRoom')}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                options={roomOptions}
              />
            )}
            <Select
              id="tk-category"
              label={t('maintenance.fieldCategory')}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={EQUIPMENT_CATEGORIES.map((c) => ({
                value: c,
                label: localizeLabel(c, lang),
              }))}
            />
          </div>
          <div className="settings-grid-2">
            <div className="stack-col">
              <Input
                id="tk-reporter"
                label={t('maintenance.fieldReporter')}
                value={isStudent ? (user?.fullName ?? '') : reportedBy}
                onChange={(e) => {
                  setReportedBy(e.target.value);
                  if (ticketErrors.reportedBy) {
                    setTicketErrors((prev) => ({ ...prev, reportedBy: '' }));
                  }
                }}
                disabled={isStudent}
              />
              {ticketErrors.reportedBy && (
                <span className="field-error">{ticketErrors.reportedBy}</span>
              )}
            </div>
            <Select
              id="tk-priority"
              label={t('maintenance.fieldPriority')}
              value={priority}
              onChange={(e) => setPriority(e.target.value as MaintenancePriority)}
              options={[
                { value: 'urgent', label: t('maintenancePriority.urgent') },
                { value: 'medium', label: t('maintenancePriority.medium') },
                { value: 'low', label: t('maintenancePriority.low') },
              ]}
            />
          </div>
          <div className="stack-col">
            <Input
              id="tk-equipment"
              label={t('maintenance.fieldEquipment')}
              placeholder={t('maintenance.fieldEquipmentPlaceholder')}
              value={equipment}
              onChange={(e) => {
                setEquipment(e.target.value);
                if (ticketErrors.equipment) {
                  setTicketErrors((prev) => ({ ...prev, equipment: '' }));
                }
              }}
            />
            {ticketErrors.equipment && (
              <span className="field-error">{ticketErrors.equipment}</span>
            )}
          </div>
          <div className="stack-col">
            <Input
              id="tk-desc"
              label={t('maintenance.fieldDescription')}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (ticketErrors.description) {
                  setTicketErrors((prev) => ({ ...prev, description: '' }));
                }
              }}
            />
            {ticketErrors.description && (
              <span className="field-error">{ticketErrors.description}</span>
            )}
          </div>
        </form>
      </Modal>
    </>
  );
}
