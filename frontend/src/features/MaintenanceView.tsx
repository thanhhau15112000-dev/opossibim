import { useMemo, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { CheckCircle2, CircleSlash, Flame, Plus, UserRound, Wrench } from 'lucide-react';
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
  SearchInput,
  SegmentedTabs,
  Select,
  type BadgeTone,
} from '../components/ui';
import { localizeLabel } from '../i18n/localizeData';
import { daysSinceVn, formatDate } from '../lib/format';
import type {
  DormRoom,
  MaintenanceCancelReason,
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
  onStartTicket: (id: string) => void;
  onCompleteTicket: (id: string, resolutionNote?: string) => void;
  onCancelTicket: (id: string, reason: MaintenanceCancelReason, note?: string) => void;
}

type Filter = 'open' | 'completed' | 'cancelled' | 'all';
type Action = { id: string; mode: 'complete' | 'cancel' };

const STATUS_TONE: Record<MaintenanceStatus, BadgeTone> = {
  new: 'warning',
  in_progress: 'info',
  completed: 'success',
  cancelled: 'neutral',
};
const STATUS_ORDER: Record<MaintenanceStatus, number> = { new: 0, in_progress: 1, completed: 2, cancelled: 3 };
const PRIORITY_ORDER: Record<MaintenancePriority, number> = { urgent: 0, medium: 1, low: 2 };
const CANCEL_REASONS: MaintenanceCancelReason[] = ['duplicate', 'working', 'not_dorm', 'other'];

/** Equipment found in a room, grouped by the trade that repairs it. */
const EQUIPMENT: Record<string, string[]> = {
  'Điện': ['Bóng đèn', 'Đèn LED học tập', 'Quạt trần', 'Ổ cắm'],
  'Nước': ['Vòi sen', 'Vòi lavabo', 'Bồn cầu', 'Đường ống thoát nước'],
  'Máy lạnh': ['Máy lạnh'],
  'Nội thất': ['Giường tầng', 'Tủ đồ', 'Bàn ghế', 'Khóa cửa'],
};
const CATEGORIES = Object.keys(EQUIPMENT);

const isOpen = (tk: MaintenanceTicket) => tk.status === 'new' || tk.status === 'in_progress';

export function MaintenanceView({
  tickets,
  rooms,
  residents = [],
  onCreateTicket,
  onStartTicket,
  onCompleteTicket,
  onCancelTicket,
}: MaintenanceViewProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const [listRef] = useAutoAnimate<HTMLUListElement>({ duration: 200 });

  const isAdmin = user?.role === USER_ROLES.ADMIN;
  const isStudent = user?.role === USER_ROLES.STUDENT;

  const studentRoomCode = useMemo(() => {
    if (!isStudent || !user?.studentCode) return '';
    return residents.find((r) => r.stayStatus === 'staying' && r.studentCode === user.studentCode)?.roomCode ?? '';
  }, [isStudent, user, residents]);

  const [filter, setFilter] = useState<Filter>('open');
  const [query, setQuery] = useState('');
  const [action, setAction] = useState<Action | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const scoped = useMemo(
    () => (isStudent ? tickets.filter((tk) => tk.isOwn !== false || tk.sharedWithRoom) : tickets),
    [tickets, isStudent],
  );

  const counts = useMemo(() => ({
    open: scoped.filter(isOpen).length,
    completed: scoped.filter((tk) => tk.status === 'completed').length,
    cancelled: scoped.filter((tk) => tk.status === 'cancelled').length,
    all: scoped.length,
  }), [scoped]);

  // Open tickets: waiting first, urgent first, oldest report first so nothing sits too long.
  // Closed tickets: most recently closed first.
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped
      .filter((tk) => (filter === 'all' ? true : filter === 'open' ? isOpen(tk) : tk.status === filter))
      .filter((tk) => !q || [tk.ticketCode, tk.roomCode, tk.reportedBy, localizeLabel(tk.equipment, lang)]
        .some((field) => field.toLowerCase().includes(q)))
      .sort((a, b) => {
        if (isOpen(a) && isOpen(b)) {
          return STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
            || PRIORITY_ORDER[a.priority ?? 'medium'] - PRIORITY_ORDER[b.priority ?? 'medium']
            || a.createdAt.localeCompare(b.createdAt);
        }
        return STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
          || (b.closedAt ?? b.createdAt).localeCompare(a.closedAt ?? a.createdAt);
      });
  }, [scoped, filter, query, lang]);

  if (isStudent && !studentRoomCode && scoped.length === 0) {
    return (
      <EmptyState
        title={t('studentPortal.noRoomMaintenanceTitle')}
        description={t('studentPortal.noRoomMaintenanceDesc')}
      />
    );
  }

  const start = (tk: MaintenanceTicket) => {
    onStartTicket(tk.id);
    toast.success(t('maintenance.toastStarted', { code: tk.ticketCode }));
  };

  return (
    <div className="maint">
      <div className="maint-toolbar">
        <SegmentedTabs
          value={filter}
          onChange={(value) => { setFilter(value); setAction(null); }}
          options={[
            { value: 'open', label: t('maintenance.filterOpen', { count: counts.open }) },
            { value: 'completed', label: t('maintenanceStatus.completed') },
            { value: 'cancelled', label: t('maintenanceStatus.cancelled') },
            { value: 'all', label: t('maintenance.filterAll') },
          ]}
        />
        {isAdmin && (
          <SearchInput
            bordered
            className="maint-toolbar__search"
            placeholder={t('maintenance.searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        {(isAdmin || studentRoomCode) && (
          <Button className="maint-toolbar__create" icon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>
            {t('maintenance.createTicket')}
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState title={filter === 'open' && !query ? t('maintenance.emptyOpen') : t('common.empty')} />
        </Card>
      ) : (
        <ul ref={listRef} className="tickets">
          {visible.map((tk) => {
            const acting = action?.id === tk.id ? action.mode : null;
            const open = isOpen(tk);
            const age = daysSinceVn(tk.createdAt);
            return (
              <li key={tk.id} className={`ticket ticket--${tk.status}${tk.priority === 'urgent' && open ? ' is-urgent' : ''}`}>
                <div className="ticket__body">
                  <div className="ticket__meta tabular-nums">
                    <span className="ticket__code">{tk.ticketCode}</span>
                    <span className="ticket__room">{t('maintenance.roomValue', { room: tk.roomCode })}</span>
                    <span className={open && age >= 3 ? 'ticket__late' : undefined}>
                      {open && age > 0
                        ? t('maintenance.reportedAgo', { count: age })
                        : formatDate(tk.createdAt)}
                    </span>
                    <Badge className="ticket__status" tone={STATUS_TONE[tk.status]}>
                      <span className={`status-dot status-dot--${STATUS_TONE[tk.status]}`} />
                      {t(`maintenanceStatus.${tk.status}`)}
                    </Badge>
                  </div>

                  <div className="ticket__title">
                    <h3 className="ticket__equipment">{localizeLabel(tk.equipment, lang)}</h3>
                    {tk.category && <span className="amenity-tag">{localizeLabel(tk.category, lang)}</span>}
                    {tk.priority === 'urgent' && open && (
                      <Badge tone="danger" variant="chip"><Flame size={12} />{t('maintenancePriority.urgent')}</Badge>
                    )}
                  </div>

                  <p className="ticket__desc">{localizeLabel(tk.description, lang)}</p>

                  {tk.status === 'completed' && (
                    <p className="ticket__outcome ticket__outcome--done">
                      <CheckCircle2 size={14} />
                      <span>
                        {t('maintenance.doneOn', { date: formatDate(tk.closedAt) })}
                        {tk.resolutionNote && ` · ${localizeLabel(tk.resolutionNote, lang)}`}
                      </span>
                    </p>
                  )}
                  {tk.status === 'cancelled' && (
                    <p className="ticket__outcome">
                      <CircleSlash size={14} />
                      <span>
                        {t('maintenance.cancelledOn', { date: formatDate(tk.closedAt) })}
                        {' · '}
                        {tk.cancelReason === 'other' ? tk.cancelNote : t(`maintenance.cancelReason.${tk.cancelReason ?? 'other'}`)}
                      </span>
                    </p>
                  )}

                  {(!isStudent || (isAdmin && open && !acting)) && (
                    <div className="ticket__foot">
                      {!isStudent && (
                        <span className="ticket__reporter">
                          <UserRound size={13} />
                          {localizeLabel(tk.reportedBy, lang)}
                        </span>
                      )}
                      {isAdmin && open && !acting && (
                        <div className="ticket__actions">
                          <Button size="sm" variant="ghost" onClick={() => setAction({ id: tk.id, mode: 'cancel' })}>
                            {t('maintenance.cancelBtn')}
                          </Button>
                          {tk.status === 'new' ? (
                            <Button size="sm" icon={<Wrench size={14} />} onClick={() => start(tk)}>
                              {t('maintenance.startBtn')}
                            </Button>
                          ) : (
                            <Button size="sm" icon={<CheckCircle2 size={14} />} onClick={() => setAction({ id: tk.id, mode: 'complete' })}>
                              {t('maintenance.completeBtn')}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {acting === 'complete' && (
                    <CompleteForm
                      ticket={tk}
                      onBack={() => setAction(null)}
                      onDone={(note) => {
                        onCompleteTicket(tk.id, note);
                        setAction(null);
                        toast.success(t('maintenance.toastCompleted', { code: tk.ticketCode }));
                      }}
                    />
                  )}
                  {acting === 'cancel' && (
                    <CancelForm
                      ticket={tk}
                      onBack={() => setAction(null)}
                      onDone={(reason, note) => {
                        onCancelTicket(tk.id, reason, note);
                        setAction(null);
                        toast.success(t('maintenance.toastCancelled', { code: tk.ticketCode }));
                      }}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {createOpen && (
        <CreateTicketModal
          rooms={rooms}
          residents={residents}
          studentRoomCode={isStudent ? studentRoomCode : ''}
          onClose={() => setCreateOpen(false)}
          onCreate={(ticket) => {
            onCreateTicket(ticket);
            setCreateOpen(false);
            setFilter('open');
            toast.success(t('maintenance.toastCreated', { equipment: localizeLabel(ticket.equipment, lang), room: ticket.roomCode }));
          }}
        />
      )}
    </div>
  );
}

/** Completing a ticket: what was done is worth a line for the student, but not required. */
function CompleteForm({ ticket, onBack, onDone }: {
  ticket: MaintenanceTicket;
  onBack: () => void;
  onDone: (note?: string) => void;
}) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  return (
    <form
      className="ticket__panel"
      onSubmit={(e) => { e.preventDefault(); onDone(note.trim() || undefined); }}
    >
      <Input
        id={`done-${ticket.id}`}
        label={t('maintenance.fieldResolution')}
        value={note}
        maxLength={300}
        autoFocus
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="ticket__panel-actions">
        <Button type="button" size="sm" variant="ghost" onClick={onBack}>{t('maintenance.backBtn')}</Button>
        <Button type="submit" size="sm" icon={<CheckCircle2 size={14} />}>{t('maintenance.confirmCompleteBtn')}</Button>
      </div>
    </form>
  );
}

/** Cancelling a ticket: pick a common reason; only "other" needs words. */
function CancelForm({ ticket, onBack, onDone }: {
  ticket: MaintenanceTicket;
  onBack: () => void;
  onDone: (reason: MaintenanceCancelReason, note?: string) => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<MaintenanceCancelReason>('duplicate');
  const [note, setNote] = useState('');
  const [error, setError] = useState(false);
  return (
    <form
      className="ticket__panel"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (reason === 'other' && !note.trim()) {
          setError(true);
          document.getElementById(`cancel-note-${ticket.id}`)?.focus();
          return;
        }
        onDone(reason, reason === 'other' ? note.trim() : undefined);
      }}
    >
      <Select
        id={`cancel-${ticket.id}`}
        label={t('maintenance.fieldCancelReason')}
        value={reason}
        autoFocus
        onChange={(e) => { setReason(e.target.value as MaintenanceCancelReason); setError(false); }}
        options={CANCEL_REASONS.map((r) => ({ value: r, label: t(`maintenance.cancelReason.${r}`) }))}
      />
      {reason === 'other' && (
        <Input
          id={`cancel-note-${ticket.id}`}
          label={t('maintenance.fieldCancelNote')}
          value={note}
          maxLength={300}
          autoFocus
          aria-invalid={error}
          aria-describedby={error ? `cancel-error-${ticket.id}` : undefined}
          onChange={(e) => { setNote(e.target.value); setError(false); }}
        />
      )}
      <div className="ticket__panel-actions">
        <Button type="button" size="sm" variant="ghost" onClick={onBack}>{t('maintenance.backBtn')}</Button>
        <Button type="submit" size="sm" variant="dark" icon={<CircleSlash size={14} />}>{t('maintenance.confirmCancelBtn')}</Button>
      </div>
      {error && (
        <span id={`cancel-error-${ticket.id}`} className="field-error ticket__panel-error">
          {t('common.errRequired')}
        </span>
      )}
    </form>
  );
}

function CreateTicketModal({ rooms, residents, studentRoomCode, onClose, onCreate }: {
  rooms: DormRoom[];
  residents: Resident[];
  /** Set for a student: they report for the room they live in. */
  studentRoomCode: string;
  onClose: () => void;
  onCreate: (ticket: Omit<MaintenanceTicket, 'id' | 'ticketCode' | 'createdAt' | 'status'>) => void;
}) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const managerName = user?.fullName ?? t('maintenance.reporterManager');

  const roomCodes = useMemo(
    () => [...new Set(rooms.map((r) => r.roomCode.replace(/^Phòng\s+/i, '').trim()))],
    [rooms],
  );
  const [room, setRoom] = useState(studentRoomCode || roomCodes[0] || '');
  const [reportedBy, setReportedBy] = useState(managerName);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [equipment, setEquipment] = useState(EQUIPMENT[CATEGORIES[0]][0]);
  const [priority, setPriority] = useState<MaintenancePriority>('medium');
  const [visibility, setVisibility] = useState<'shared' | 'private'>('shared');
  const [description, setDescription] = useState('');
  const [error, setError] = useState(false);

  // A manager logs either their own report or one a resident of that room phoned in.
  const reporterOptions = [
    { value: managerName, label: `${managerName} · ${t('maintenance.reporterManager')}` },
    ...residents
      .filter((r) => r.stayStatus === 'staying' && r.roomCode === room)
      .map((r) => ({ value: r.name, label: `${r.name} · ${r.bedCode}` })),
  ];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !room) { setError(true); return; }
    const matchedRoom = rooms.find((r) => r.roomCode.replace(/^Phòng\s+/i, '').trim() === room);
    onCreate({
      roomId: matchedRoom?.id,
      roomCode: room,
      reportedBy: studentRoomCode ? (user?.fullName ?? '') : reportedBy,
      category,
      equipment,
      priority,
      sharedWithRoom: visibility === 'shared',
      description: description.trim(),
    });
  };

  return (
    <Modal
      open
      title={studentRoomCode ? t('maintenance.modalCreateTitleRoom', { room: studentRoomCode }) : t('maintenance.modalCreateTitle')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" form="create-ticket-form">{t('maintenance.submitBtn')}</Button>
        </>
      }
    >
      <form id="create-ticket-form" className="form-grid" noValidate onSubmit={submit}>
        {!studentRoomCode && (
          <div className="settings-grid-2">
            <Select
              id="tk-room"
              label={t('maintenance.fieldRoom')}
              value={room}
              onChange={(e) => { setRoom(e.target.value); setReportedBy(managerName); }}
              options={roomCodes.map((code) => ({ value: code, label: t('maintenance.roomValue', { room: code }) }))}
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
            onChange={(e) => { setCategory(e.target.value); setEquipment(EQUIPMENT[e.target.value][0]); }}
            options={CATEGORIES.map((c) => ({ value: c, label: localizeLabel(c, lang) }))}
          />
          <Select
            id="tk-equipment"
            label={t('maintenance.fieldEquipment')}
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            options={EQUIPMENT[category].map((item) => ({ value: item, label: localizeLabel(item, lang) }))}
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
        <div className="ui-field">
          <span className="ui-field__label">{t('maintenance.fieldVisibility')}</span>
          <SegmentedTabs
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: 'shared', label: t('maintenance.sharedRoom') },
              { value: 'private', label: t('maintenance.privateIssue') },
            ]}
          />
        </div>
        <div className="stack-col">
          <Input
            id="tk-desc"
            label={t('maintenance.fieldDescription')}
            value={description}
            maxLength={300}
            onChange={(e) => { setDescription(e.target.value); setError(false); }}
          />
          <span className="field-error field-error--slot" role="alert">{error && t('common.errRequired')}</span>
        </div>
      </form>
    </Modal>
  );
}
