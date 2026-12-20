import { useMemo, useState } from 'react';
import { ArrowRightLeft, Plus, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Badge, Button, Card, ConnectionErrorBanner, EmptyState, Input, LoadingSkeleton, Modal, Select,
  type BadgeTone,
} from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate, formatMoney, todayVn } from '../lib/format';
import type { AvailableBedDto, BedDto, RoomDto, RoomState } from '../types/dorm';
import './features.css';

const statusTone: Record<RoomState, BadgeTone> = { AVAILABLE: 'success', FULL: 'info', MAINTENANCE: 'warning' };
const ROOM_TYPES = ['STANDARD_4', 'AC_4', 'SERVICE_2'];

/** ADMIN room map: the only place to check beds, toggle bed maintenance and transfer a resident. */
export function RoomsView() {
  const { t } = useTranslation();
  const { data, failed, loading, reload } = useApiData<RoomDto[]>('/api/rooms');
  const [building, setBuilding] = useState('all');
  const [floor, setFloor] = useState('all');
  const [gender, setGender] = useState('all');
  const [status, setStatus] = useState('all');
  const [openRoom, setOpenRoom] = useState<RoomDto | null>(null);
  const [creating, setCreating] = useState(false);

  const rooms = useMemo(() => data ?? [], [data]);
  const buildings = useMemo(() => [...new Set(rooms.map((r) => r.buildingCode))], [rooms]);
  const floors = useMemo(() => [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b), [rooms]);
  const visible = rooms.filter((r) =>
    (building === 'all' || r.buildingCode === building) &&
    (floor === 'all' || String(r.floor) === floor) &&
    (gender === 'all' || r.genderType === gender) &&
    (status === 'all' || r.status === status));

  const totals = rooms.reduce(
    (acc, r) => ({
      beds: acc.beds + r.bedCount,
      occupied: acc.occupied + r.occupiedBeds,
      maintenance: acc.maintenance + r.maintenanceBeds,
    }),
    { beds: 0, occupied: 0, maintenance: 0 },
  );

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <>
      {failed && (
        <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={reload} />
      )}
      <div className="room-summary-bar">
        <span className="room-summary-chip">{t('dorm.rooms.totalBeds', { count: totals.beds })}</span>
        <span className="room-summary-chip">{t('dorm.rooms.occupiedBeds', { count: totals.occupied })}</span>
        <span className="room-summary-chip">{t('dorm.rooms.maintenanceBeds', { count: totals.maintenance })}</span>
      </div>

      <div className="section-head section-head--flush room-toolbar">
        <div className="toolbar-actions">
          <Select aria-label={t('dorm.rooms.filterBuilding')} value={building} onChange={(e) => setBuilding(e.target.value)}
            options={[{ value: 'all', label: t('dorm.rooms.allBuildings') }, ...buildings.map((b) => ({ value: b, label: t('dorm.buildingLabel', { code: b }) }))]} />
          <Select aria-label={t('dorm.rooms.filterFloor')} value={floor} onChange={(e) => setFloor(e.target.value)}
            options={[{ value: 'all', label: t('dorm.rooms.allFloors') }, ...floors.map((f) => ({ value: String(f), label: t('dorm.rooms.floor', { floor: f }) }))]} />
          <Select aria-label={t('dorm.rooms.filterGender')} value={gender} onChange={(e) => setGender(e.target.value)}
            options={[{ value: 'all', label: t('dorm.rooms.allZones') }, { value: 'MALE', label: t('dorm.zone.MALE') }, { value: 'FEMALE', label: t('dorm.zone.FEMALE') }]} />
          <Select aria-label={t('dorm.rooms.filterStatus')} value={status} onChange={(e) => setStatus(e.target.value)}
            options={[{ value: 'all', label: t('dorm.rooms.allStatuses') }, ...(['AVAILABLE', 'FULL', 'MAINTENANCE'] as const).map((s) => ({ value: s, label: t(`roomStatus.${s.toLowerCase()}`) }))]} />
        </div>
        <Button icon={<Plus size={15} />} onClick={() => setCreating(true)}>{t('dorm.rooms.addRoom')}</Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState title={t('dorm.rooms.empty')} />
      ) : (
        <div className="classes-grid">
          {visible.map((room) => (
            <Card key={room.id} className={`class-card class-card--interactive class-card--status-${room.status.toLowerCase()}`}>
              <button type="button" className="room-card-button" onClick={() => setOpenRoom(room)}>
                <div className="class-card__head">
                  <div className="stack-col">
                    <span className="section-title">{room.roomCode}</span>
                    <span className="class-card__program">
                      {t('dorm.buildingLabel', { code: room.buildingCode })} • {t('dorm.rooms.floor', { floor: room.floor })} • {room.genderType ? t(`dorm.zone.${room.genderType}`) : t('dorm.zone.unset')}
                    </span>
                  </div>
                  <Badge tone={statusTone[room.status]} variant="chip">{t(`roomStatus.${room.status.toLowerCase()}`)}</Badge>
                </div>
                <div className="room-meta-strip">
                  <span className="room-price tabular-nums">{formatMoney(room.monthlyPrice)}<span className="room-price__unit">/{t('rooms.perMonthShort')}</span></span>
                  <span className="amenity-tag">{t(`dorm.roomType.${room.roomType}`, { defaultValue: room.roomType })}</span>
                </div>
                <div className="room-progress" aria-hidden="true">
                  <div className={`room-progress__bar room-progress__bar--${room.status.toLowerCase()}`}
                    style={{ width: `${Math.round((room.occupiedBeds / Math.max(1, room.bedCount)) * 100)}%` }} />
                </div>
                <span className="cell-sub tabular-nums">
                  {t('dorm.rooms.occupancy', { occupied: room.occupiedBeds, beds: room.bedCount })}
                  {room.maintenanceBeds > 0 && ` • ${t('dorm.rooms.maintenanceBeds', { count: room.maintenanceBeds })}`}
                </span>
              </button>
            </Card>
          ))}
        </div>
      )}

      {openRoom && <RoomBedsModal room={openRoom} onClose={() => setOpenRoom(null)} onChanged={reload} />}
      {creating && <CreateRoomModal buildings={buildings} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); reload(); }} />}
    </>
  );
}

function RoomBedsModal({ room, onClose, onChanged }: { room: RoomDto; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const { data: beds, loading, reload } = useApiData<BedDto[]>(`/api/rooms/${room.id}/beds`);
  const [moving, setMoving] = useState<BedDto | null>(null);
  const [busy, setBusy] = useState(false);

  const toggleMaintenance = async (bed: BedDto) => {
    setBusy(true);
    try {
      await apiClient.patch(`/api/beds/${bed.id}`, { maintenance: !bed.maintenance });
      toast.success(t(bed.maintenance ? 'dorm.rooms.toastBedActive' : 'dorm.rooms.toastBedMaintenance', { bed: bed.bedCode }));
      reload();
      onChanged();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={`${room.roomCode} • ${t('dorm.buildingLabel', { code: room.buildingCode })}`} onClose={onClose}>
      {loading || !beds ? (
        <LoadingSkeleton rows={3} />
      ) : moving ? (
        <TransferForm bed={moving} onCancel={() => setMoving(null)} onDone={() => { setMoving(null); reload(); onChanged(); }} />
      ) : (
        <div className="divided-list">
          {beds.map((bed) => (
            <div key={bed.id} className="divided-list__item">
              <div className="stack-col">
                <span className="cell-primary tabular-nums">
                  {bed.bedCode} {bed.maintenance ? <Badge tone="warning" variant="chip">{t('roomStatus.maintenance')}</Badge> : null}
                </span>
                {bed.stayId ? (
                  <span className="cell-sub">{bed.studentName} • {bed.studentCode} • {t('dorm.checkInSince', { date: formatDate(bed.checkIn) })}</span>
                ) : (
                  <span className="cell-sub">{t('dorm.rooms.bedEmpty')}</span>
                )}
              </div>
              <div className="table-action-group">
                {bed.stayId && (
                  <Button size="sm" variant="outline" icon={<ArrowRightLeft size={14} />} onClick={() => setMoving(bed)}>
                    {t('dorm.rooms.transfer')}
                  </Button>
                )}
                <Button size="sm" variant="ghost" icon={<Wrench size={14} />} disabled={busy} onClick={() => void toggleMaintenance(bed)}>
                  {bed.maintenance ? t('dorm.rooms.endMaintenance') : t('dorm.rooms.startMaintenance')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function TransferForm({ bed, onCancel, onDone }: { bed: BedDto; onCancel: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { data: options, loading } = useApiData<AvailableBedDto[]>(`/api/beds/available?registrationId=${encodeURIComponent(bed.registrationId ?? '')}`);
  const [bedId, setBedId] = useState('');
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(todayVn());
  const [busy, setBusy] = useState(false);
  const target = options?.find((o) => o.id === (bedId || options[0]?.id));

  const submit = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await apiClient.post(`/api/stays/${bed.stayId}/transfer`, { bedId: target.id, reason: reason.trim(), transferDate: date });
      toast.success(t('dorm.rooms.toastTransferred', { name: bed.studentName, room: target.roomCode }));
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={2} />;
  return (
    <div className="form-grid">
      <span className="cell-primary">{t('dorm.rooms.transferTitle', { name: bed.studentName })}</span>
      {options && options.length > 0 ? (
        <>
          <Select id="transfer-bed" label={t('dorm.rooms.newBed')} value={target?.id ?? ''} onChange={(e) => setBedId(e.target.value)}
            options={options.map((o) => ({ value: o.id, label: `${t('dorm.buildingLabel', { code: o.buildingCode })} • ${o.roomCode} • ${o.bedCode} • ${formatMoney(o.monthlyPrice)}` }))} />
          <Input id="transfer-reason" label={t('dorm.rooms.reason')} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          <Input id="transfer-date" type="date" label={t('dorm.rooms.transferDate')} value={date} min={bed.checkIn ?? undefined} max={todayVn()} onChange={(e) => setDate(e.target.value)} />
          {target && (
            <p className="cell-sub">
              {t('dorm.rooms.transferSummary', {
                from: bed.bedCode, fromPrice: formatMoney(bed.monthlyPrice ?? 0),
                to: `${target.roomCode} • ${target.bedCode}`, toPrice: formatMoney(target.monthlyPrice), date: formatDate(date),
              })}
            </p>
          )}
        </>
      ) : (
        <p className="cell-sub">{t('dorm.reg.noBeds')}</p>
      )}
      <div className="table-action-group">
        <Button variant="ghost" onClick={onCancel}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={busy || !target || reason.trim().length < 3} onClick={() => void submit()}>
          {t('dorm.rooms.confirmTransfer')}
        </Button>
      </div>
    </div>
  );
}

function CreateRoomModal({ buildings, onClose, onCreated }: { buildings: string[]; onClose: () => void; onCreated: () => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({ buildingCode: buildings[0] ?? '', roomCode: '', floor: '1', roomType: 'STANDARD_4', capacity: '4', monthlyPrice: '800000' });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const valid = form.buildingCode.trim() && form.roomCode.trim().length >= 2 && Number(form.capacity) >= 1 && Number(form.capacity) <= 12;

  const submit = async () => {
    setBusy(true);
    try {
      await apiClient.post('/api/rooms', {
        buildingCode: form.buildingCode.trim(), roomCode: form.roomCode.trim(), floor: Number(form.floor),
        roomType: form.roomType, capacity: Number(form.capacity), monthlyPrice: Number(form.monthlyPrice),
      });
      toast.success(t('dorm.rooms.toastCreated', { room: form.roomCode.trim() }));
      onCreated();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title={t('dorm.rooms.addRoom')} onClose={onClose}
      footer={<><Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button><Button variant="primary" disabled={busy || !valid} onClick={() => void submit()}>{t('common.save')}</Button></>}>
      <div className="form-grid">
        <Input id="room-building" label={t('dorm.rooms.buildingCode')} value={form.buildingCode} onChange={set('buildingCode')} />
        <Input id="room-code" label={t('dorm.rooms.roomCode')} value={form.roomCode} onChange={set('roomCode')} />
        <Input id="room-floor" type="number" min={1} max={20} label={t('dorm.rooms.floorLabel')} value={form.floor} onChange={set('floor')} />
        <Select id="room-type" label={t('dorm.rooms.roomTypeLabel')} value={form.roomType} onChange={set('roomType')}
          options={ROOM_TYPES.map((type) => ({ value: type, label: t(`dorm.roomType.${type}`) }))} />
        <Input id="room-capacity" type="number" min={1} max={12} label={t('dorm.rooms.capacity')} value={form.capacity} onChange={set('capacity')} />
        <Input id="room-price" type="number" min={0} label={t('dorm.rooms.price')} value={form.monthlyPrice} onChange={set('monthlyPrice')} />
      </div>
    </Modal>
  );
}
