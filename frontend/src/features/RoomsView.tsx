import { useMemo, useState } from 'react';
import { ArrowRightLeft, BedSingle, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Badge, Button, ConnectionErrorBanner, EmptyState, Input, LoadingSkeleton, Modal, Select, Swap,
  type BadgeTone,
} from '../components/ui';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import { formatDate, formatMoney, todayVn } from '../lib/format';
import type { AvailableBedDto, BedDto, RoomDto } from '../types/dorm';
import { BedGrid } from './BedGrid';
import { bedState, bunksOf, type BedState } from './bedState';
import './features.css';

const bedTone: Record<BedState, BadgeTone> = { empty: 'success', occupied: 'info', maintenance: 'warning' };
const ROOM_TYPES = ['STANDARD_4', 'AC_4', 'SERVICE_2'];

/** ADMIN room map grouped by building and floor; the bed layout is the only place to toggle maintenance and transfer a resident. */
export function RoomsView({ onChanged }: { onChanged?: () => void }) {
  const { t } = useTranslation();
  const { data, failed, loading, reload } = useApiData<RoomDto[]>('/api/rooms');
  // After a write the dashboard's copy of the rooms is stale too.
  const changed = () => { reload(); onChanged?.(); };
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

  if (loading) return <LoadingSkeleton rows={6} />;

  return (
    <>
      {failed && (
        <ConnectionErrorBanner title={t('auth.apiOfflineTitle')} message={t('apiErrors.GENERIC')} retryLabel={t('auth.retryBtn')} onRetry={reload} />
      )}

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
        <>
          <RoomLegend />
          <div className="campus">
            {buildingsOf(visible).map((group) => (
              <BuildingMap key={group.buildingCode} group={group} onOpen={setOpenRoom} />
            ))}
          </div>
        </>
      )}

      {openRoom && <RoomBedsModal room={openRoom} onClose={() => setOpenRoom(null)} onChanged={changed} />}
      {creating && <CreateRoomModal buildings={buildings} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); changed(); }} />}
    </>
  );
}

interface BuildingGroup { buildingCode: string; floors: [number, RoomDto[]][] }

/** Rooms by building, then by floor from the ground up, so one screen shows the whole dorm. */
function buildingsOf(rooms: RoomDto[]): BuildingGroup[] {
  const byBuilding = new Map<string, Map<number, RoomDto[]>>();
  for (const room of rooms) {
    const floorsOfBuilding = byBuilding.get(room.buildingCode) ?? new Map<number, RoomDto[]>();
    floorsOfBuilding.set(room.floor, [...(floorsOfBuilding.get(room.floor) ?? []), room]);
    byBuilding.set(room.buildingCode, floorsOfBuilding);
  }
  return [...byBuilding.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([buildingCode, floorsOfBuilding]) => ({
      buildingCode,
      floors: [...floorsOfBuilding.entries()]
        .sort(([a], [b]) => a - b)
        .map(([floorNo, floorRooms]): [number, RoomDto[]] => [floorNo, floorRooms.sort((x, y) => x.roomCode.localeCompare(y.roomCode))]),
    }));
}

function RoomLegend() {
  const { t } = useTranslation();
  return (
    <div className="room-legend">
      {(['occupied', 'free', 'maintenance'] as const).map((state) => (
        <span key={state} className="room-legend__item"><BedSingle size={16} strokeWidth={2.25} className={`bunk__bed bunk__bed--${state}`} />{t(`dorm.rooms.bed_${state}`)}</span>
      ))}
      <span className="room-legend__item"><span className="room-legend__swatch unit--maintenance" />{t('dorm.rooms.state.maintenance')}</span>
    </div>
  );
}

/** A building drawn as a cross-section: roof with its name, floors stacked top to bottom, rooms side by side. */
function BuildingMap({ group, onOpen }: { group: BuildingGroup; onOpen: (room: RoomDto) => void }) {
  const { t } = useTranslation();
  const rooms = group.floors.flatMap(([, floorRooms]) => floorRooms);
  const beds = rooms.reduce((n, r) => n + r.bedCount, 0);
  const occupied = rooms.reduce((n, r) => n + r.occupiedBeds, 0);
  const zones = [...new Set(rooms.map((r) => r.genderType).filter(Boolean))];
  const topDown = [...group.floors].reverse();

  return (
    <section className="tower" aria-label={t('dorm.buildingLabel', { code: group.buildingCode })}>
      <header className="tower__roof">
        <h3 className="tower__name">
          {t('dorm.buildingLabel', { code: group.buildingCode })}
          {zones.length > 0 && <span className="tower__zone">{zones.map((z) => t(`dorm.zone.${z}`)).join(', ')}</span>}
        </h3>
        <span className="tower__occupancy tabular-nums" title={t('dorm.rooms.occupancy', { occupied, beds })}>{occupied}/{beds}</span>
      </header>
      {topDown.map(([floorNo, floorRooms]) => (
        <div key={floorNo} className="tower__floor">
          <div className="tower__level tabular-nums" title={t('dorm.rooms.floor', { floor: floorNo })}>{floorNo}</div>
          <div className="tower__rooms">
            {floorRooms.map((room) => <RoomTile key={room.id} room={room} onOpen={() => onOpen(room)} />)}
          </div>
        </div>
      ))}
      <div className="tower__ground" aria-hidden="true" />
    </section>
  );
}

/** One room seen from above: bunk beds along the wall, each split into its upper and lower bed. */
function RoomTile({ room, onOpen }: { room: RoomDto; onOpen: () => void }) {
  const { t } = useTranslation();
  const state = room.status.toLowerCase() as 'available' | 'full' | 'maintenance';
  const summary = [room.roomCode, t(`dorm.roomType.${room.roomType}`, { defaultValue: room.roomType }),
    `${formatMoney(room.monthlyPrice)}/${t('rooms.perMonthShort')}`,
    t('dorm.rooms.occupancy', { occupied: room.occupiedBeds, beds: room.bedCount })].join(' • ');

  return (
    <button type="button" className={`unit unit--${state}`} title={summary} aria-label={summary} onClick={onOpen}>
      <span className="unit__head">
        <strong className="unit__code tabular-nums">{room.roomCode}</strong>
        <span className="unit__count tabular-nums">{room.occupiedBeds}/{room.bedCount}</span>
      </span>
      <span className="unit__plan" aria-hidden="true">
        {bunksOf(room.beds).map((bunk, i) => (
          <span key={i} className="bunk">
            {bunk.upper ? <BedSingle size={20} strokeWidth={2.25} className={`bunk__bed bunk__bed--${bunk.upper}`} /> : <span className="bunk__bed" />}
            <BedSingle size={20} strokeWidth={2.25} className={`bunk__bed bunk__bed--${bunk.lower}`} />
          </span>
        ))}
      </span>
    </button>
  );
}

function RoomBedsModal({ room, onClose, onChanged }: { room: RoomDto; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation();
  const { data: beds, loading, reload } = useApiData<BedDto[]>(`/api/rooms/${room.id}/beds`);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [moving, setMoving] = useState<BedDto | null>(null);
  const [editing, setEditing] = useState(false);
  const [editingBed, setEditingBed] = useState<BedDto | null>(null);
  const [busy, setBusy] = useState(false);
  const selected = beds?.find((b) => b.id === selectedId) ?? null;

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
    <Modal open title={`${room.roomCode} • ${t('dorm.buildingLabel', { code: room.buildingCode })}`} onClose={onClose}
      height={680}
      actions={!editing && !moving && !editingBed && (
        <Button size="sm" variant="outline" icon={<Pencil size={14} />} onClick={() => setEditing(true)}>{t('dorm.rooms.editRoom')}</Button>
      )}>
      {editing ? (
        <EditRoomForm room={room} onCancel={() => setEditing(false)} onDone={() => { onChanged(); onClose(); }} />
      ) : loading || !beds ? (
        <LoadingSkeleton rows={3} />
      ) : editingBed ? (
        <EditBedForm bed={editingBed} onCancel={() => setEditingBed(null)}
          onDone={() => { setEditingBed(null); reload(); onChanged(); }} />
      ) : moving ? (
        <TransferForm bed={moving} onCancel={() => setMoving(null)} onDone={() => { setMoving(null); reload(); onChanged(); }} />
      ) : (
        <>
          <BedGrid beds={beds} selectedId={selectedId} onSelect={setSelectedId}
            onEdit={(bed) => setEditingBed(beds.find((b) => b.id === bed.id) ?? null)} />
          <div className="bed-detail">
            {!selected ? (
              <span className="cell-sub">{t('dorm.rooms.pickBed')}</span>
            ) : (
              <>
                <div className="bed-detail__head">
                  <span className="cell-primary tabular-nums">{selected.bedCode}</span>
                  <Badge tone={bedTone[bedState(selected)]} variant="chip">
                    {selected.studentName ? t('dorm.rooms.bedOccupied') : selected.maintenance ? t('dorm.rooms.bedMaintenance') : t('dorm.rooms.bedEmpty')}
                  </Badge>
                <div className="table-action-group bed-detail__actions">
                  {selected.stayId && (
                    <Button size="sm" variant="outline" icon={<ArrowRightLeft size={14} />} onClick={() => setMoving(selected)}>
                      {t('dorm.rooms.transfer')}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" icon={<Wrench size={14} />} disabled={busy} onClick={() => void toggleMaintenance(selected)}>
                    <Swap active={selected.maintenance ? 'end' : 'start'} views={{ end: t('dorm.rooms.endMaintenance'), start: t('dorm.rooms.startMaintenance') }} />
                  </Button>
                </div>
                </div>
                {selected.stayId ? (
                  <dl className="detail-list">
                    <dt>{t('dorm.rooms.resident')}</dt><dd>{selected.studentName}</dd>
                    <dt>{t('dorm.portal.studentCode')}</dt><dd className="tabular-nums">{selected.studentCode}</dd>
                    <dt>{t('dorm.portal.faculty')}</dt><dd>{selected.faculty ?? '—'}</dd>
                    <dt>{t('dorm.portal.phone')}</dt><dd className="tabular-nums">{selected.phone ?? '—'}</dd>
                    <dt>{t('dorm.portal.emergency')}</dt><dd>{selected.emergencyName ? `${selected.emergencyName} • ${selected.emergencyPhone}` : '—'}</dd>
                    <dt>{t('dorm.rooms.checkIn')}</dt><dd className="tabular-nums">{formatDate(selected.checkIn)}</dd>
                    <dt>{t('dorm.rooms.monthlyPrice')}</dt><dd className="tabular-nums">{formatMoney(selected.monthlyPrice ?? room.monthlyPrice)}/{t('rooms.perMonthShort')}</dd>
                  </dl>
                ) : (
                  <dl className="detail-list">
                    <dt>{t('dorm.portal.roomType')}</dt><dd>{t(`dorm.roomType.${room.roomType}`, { defaultValue: room.roomType })}</dd>
                    <dt>{t('dorm.rooms.zone')}</dt><dd>{room.genderType ? t(`dorm.zone.${room.genderType}`) : t('dorm.zone.unset')}</dd>
                    <dt>{t('dorm.rooms.monthlyPrice')}</dt><dd className="tabular-nums">{formatMoney(room.monthlyPrice)}/{t('rooms.perMonthShort')}</dd>
                  </dl>
                )}
              </>
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

/** Edits one bed: its code (which also orders the bunk) and whether it is under maintenance. */
function EditBedForm({ bed, onCancel, onDone }: { bed: BedDto; onCancel: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [bedCode, setBedCode] = useState(bed.bedCode);
  const [maintenance, setMaintenance] = useState(bed.maintenance ? 'on' : 'off');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await apiClient.patch(`/api/beds/${bed.id}`, { bedCode: bedCode.trim(), maintenance: maintenance === 'on' });
      toast.success(t('dorm.rooms.toastBedUpdated', { bed: bedCode.trim() }));
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-grid">
      <span className="cell-primary">{t('dorm.rooms.editBed', { bed: bed.bedCode })}</span>
      <Input id="edit-bed-code" label={t('dorm.rooms.bedCode')} value={bedCode} maxLength={10} onChange={(e) => setBedCode(e.target.value)} />
      <Select id="edit-bed-maintenance" label={t('dorm.rooms.bedStatus')} value={maintenance} onChange={(e) => setMaintenance(e.target.value)}
        options={[{ value: 'off', label: t('dorm.rooms.bedInUse') }, { value: 'on', label: t('dorm.rooms.bedMaintenance') }]} />
      {bed.studentName && (
        <Swap active={maintenance === 'on' ? 'warn' : 'none'} views={{
          warn: <span className="cell-sub">{t('dorm.rooms.bedMaintenanceOccupied', { name: bed.studentName })}</span>,
          none: null,
        }} />
      )}
      <p className="cell-sub">{t('dorm.rooms.bedCodeHint')}</p>
      <div className="table-action-group">
        <Button variant="ghost" onClick={onCancel}>{t('common.cancel')}</Button>
        <Button variant="primary" disabled={busy || !bedCode.trim()} onClick={() => void save()}>{t('common.save')}</Button>
      </div>
    </div>
  );
}

/** Edits a room; the server keeps used beds and rooms with history safe and explains a refusal. */
function EditRoomForm({ room, onCancel, onDone }: { room: RoomDto; onCancel: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({
    roomCode: room.roomCode, floor: String(room.floor), roomType: room.roomType, capacity: String(room.bedCount),
    monthlyPrice: String(room.monthlyPrice), maintenance: room.roomMaintenance ? 'on' : 'off',
  });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const capacity = Number(form.capacity);
  const valid = form.roomCode.trim().length >= 2 && Number(form.floor) >= 1 && Number(form.floor) <= 20
    && Number.isInteger(capacity) && capacity >= 1 && capacity <= 12 && Number(form.monthlyPrice) >= 0 && form.monthlyPrice !== '';

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      onDone();
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    } finally {
      setBusy(false);
    }
  };
  const save = () => run(() => apiClient.put(`/api/rooms/${room.id}`, {
    roomCode: form.roomCode.trim(), floor: Number(form.floor), roomType: form.roomType, capacity,
    monthlyPrice: Number(form.monthlyPrice), maintenance: form.maintenance === 'on',
  }), t('dorm.rooms.toastUpdated', { room: form.roomCode.trim() }));
  const remove = () => run(() => apiClient.delete(`/api/rooms/${room.id}`), t('dorm.rooms.toastDeleted', { room: room.roomCode }));

  return (
    <div className="form-grid">
      <Input id="edit-room-code" label={t('dorm.rooms.roomCode')} value={form.roomCode} onChange={set('roomCode')} />
      <Input id="edit-room-floor" type="number" min={1} max={20} label={t('dorm.rooms.floorLabel')} value={form.floor} onChange={set('floor')} />
      <Select id="edit-room-type" label={t('dorm.rooms.roomTypeLabel')} value={form.roomType} onChange={set('roomType')}
        options={ROOM_TYPES.map((type) => ({ value: type, label: t(`dorm.roomType.${type}`) }))} />
      <Input id="edit-room-capacity" type="number" min={1} max={12} label={t('dorm.rooms.capacity')} value={form.capacity} onChange={set('capacity')} />
      <Input id="edit-room-price" type="number" min={0} label={t('dorm.rooms.monthlyPrice')} value={form.monthlyPrice} onChange={set('monthlyPrice')} />
      <Select id="edit-room-maintenance" label={t('dorm.rooms.roomMaintenance')} value={form.maintenance} onChange={set('maintenance')}
        options={[{ value: 'off', label: t('dorm.rooms.roomActive') }, { value: 'on', label: t('dorm.rooms.state.maintenance') }]} />
      <p className="cell-sub">{t('dorm.rooms.editHint')}</p>
      <Swap active={confirmDelete ? 'confirm' : 'idle'} views={{
        confirm: (
        <div className="room-delete-confirm">
          <span>{t('dorm.rooms.deleteConfirm', { room: room.roomCode })}</span>
          <div className="table-action-group">
            <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
            <Button size="sm" variant="dark" disabled={busy} onClick={() => void remove()}>{t('dorm.rooms.deleteRoom')}</Button>
          </div>
        </div>
        ),
        idle: (
        <div className="table-action-group room-edit-actions">
          <Button variant="ghost" className="room-delete-btn" icon={<Trash2 size={14} />} onClick={() => setConfirmDelete(true)}>{t('dorm.rooms.deleteRoom')}</Button>
          <Button variant="ghost" onClick={onCancel}>{t('common.cancel')}</Button>
          <Button variant="primary" disabled={busy || !valid} onClick={() => void save()}>{t('common.save')}</Button>
        </div>
        ),
      }} />
    </div>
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
  const [form, setForm] = useState({ buildingCode: buildings[0] ?? '', roomCode: '', floor: '1', roomType: 'STANDARD_4', capacity: '8', monthlyPrice: '800000' });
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
        <Input id="room-price" type="number" min={0} label={t('dorm.rooms.monthlyPrice')} value={form.monthlyPrice} onChange={set('monthlyPrice')} />
      </div>
    </Modal>
  );
}
