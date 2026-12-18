import { useMemo, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightLeft,
  BedDouble,
  Building2,
  LayoutGrid,
  List,
  LogOut,
  MoreVertical,
  Pencil,
  Plus,
  Power,
  Snowflake,
  Sparkles,
  UserPlus,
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
  DataTable,
  Input,
  Modal,
  SegmentedTabs,
  Select,
  type BadgeTone,
  type TableColumn,
} from '../components/ui';
import { localizeLabel } from '../i18n/localizeData';
import type {
  DormRegistration,
  DormRoom,
  InvoiceStatus,
  Resident,
  RoomFilter,
} from '../types/student';
import './features.css';

export interface ClassesViewProps {
  rooms: DormRoom[];
  residents: Resident[];
  registrations: DormRegistration[];
  onAddRoom: (room: Omit<DormRoom, 'id'>) => Promise<void>;
  onAssignStudent?: (roomId: string, studentName: string, bedCode: string) => void;
  onToggleMaintenance?: (roomId: string) => void;
  onUpdateRoom?: (
    roomId: string,
    patch: Partial<
      Pick<
        DormRoom,
        'building' | 'roomCode' | 'roomType' | 'monthlyPrice' | 'capacity' | 'amenities'
      >
    >,
  ) => void;
  onTransferOccupant?: (fromRoomId: string, occupantName: string, toRoomId: string) => void;
  onCheckoutOccupant?: (roomId: string, occupantName: string) => void;
}

type RoomTypeCategory = 'all' | 'standard' | 'ac' | 'service';
type ViewMode = 'grid' | 'list';

interface AssignDrawerState {
  mode: 'assign';
  room: DormRoom;
  bedCode: string;
}

interface OccupiedDrawerState {
  mode: 'occupied';
  room: DormRoom;
  bedCode: string;
  occupantName: string;
}

type DrawerState = AssignDrawerState | OccupiedDrawerState | null;

const roomStatusTone: Record<DormRoom['status'], BadgeTone> = {
  available: 'success',
  full: 'info',
  maintenance: 'warning',
};

const feeToneMap: Record<InvoiceStatus, BadgeTone> = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
};

const ROOM_TYPE_PRESETS: Record<
  string,
  { price: number; amenities: string[]; defaultCapacity: number }
> = {
  'PHÒNG 4 GIƯỜNG • TIÊU CHUẨN': {
    price: 800000,
    amenities: ['Giường tầng', 'Quạt trần', 'Wi-Fi'],
    defaultCapacity: 4,
  },
  'PHÒNG 4 GIƯỜNG • MÁY LẠNH': {
    price: 1100000,
    amenities: ['Máy lạnh', 'Giường tầng', 'Wi-Fi'],
    defaultCapacity: 4,
  },
  'PHÒNG 2 GIƯỜNG • DỊCH VỤ': {
    price: 1500000,
    amenities: ['Máy lạnh', 'Dịch vụ', 'Tủ lạnh mini'],
    defaultCapacity: 2,
  },
};

const formatPrice = (price?: number) =>
  price ? `${price.toLocaleString('vi-VN')}đ` : '800.000đ';

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
};

const matchRoomCategory = (roomType: string, category: RoomTypeCategory) => {
  if (category === 'all') return true;
  const upper = roomType.toUpperCase();
  if (category === 'ac') return upper.includes('MÁY LẠNH');
  if (category === 'service') return upper.includes('DỊCH VỤ');
  return upper.includes('TIÊU CHUẨN');
};

export function ClassesView({
  rooms,
  residents,
  registrations,
  onAddRoom,
  onAssignStudent,
  onToggleMaintenance,
  onUpdateRoom,
  onTransferOccupant,
  onCheckoutOccupant,
}: ClassesViewProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const [gridRef] = useAutoAnimate<HTMLDivElement>({ duration: 240 });

  // Filters & view mode
  const [filter, setFilter] = useState<RoomFilter>('all');
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<RoomTypeCategory>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Add / Edit Room Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<DormRoom | null>(null);
  const [building, setBuilding] = useState(import.meta.env.MODE === 'staging' ? 'Tòa A' : '');
  const [roomCode, setRoomCode] = useState('');
  const [roomType, setRoomType] = useState('PHÒNG 4 GIƯỜNG • TIÊU CHUẨN');
  const [monthlyPrice, setMonthlyPrice] = useState('800000');
  const [capacity, setCapacity] = useState('4');
  const [roomFormErrors, setRoomFormErrors] = useState<Record<string, string>>({});

  // Slide-over Drawer (Assign empty bed OR inspect/transfer/checkout occupied bed)
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [assignName, setAssignName] = useState('');
  const [assignCode, setAssignCode] = useState('');
  const [transferRoomId, setTransferRoomId] = useState('');

  // Quick capacity summary metrics
  const summary = useMemo(() => {
    const totalBeds = rooms.reduce((sum, r) => sum + r.capacity, 0);
    const maintenanceBeds = rooms
      .filter((r) => r.status === 'maintenance')
      .reduce((sum, r) => sum + r.capacity, 0);
    const occupiedBeds = rooms
      .filter((r) => r.status !== 'maintenance')
      .reduce((sum, r) => sum + r.occupied, 0);
    const availableBeds = Math.max(0, totalBeds - occupiedBeds - maintenanceBeds);
    return {
      totalRooms: rooms.length,
      totalBeds,
      occupiedBeds,
      availableBeds,
      maintenanceBeds,
    };
  }, [rooms]);

  const buildingOptions = useMemo(() => {
    const unique = Array.from(new Set(rooms.map((r) => r.building)));
    return [
      { value: 'all', label: t('rooms.allBuildings') },
      ...unique.map((b) => ({ value: b, label: localizeLabel(b, lang) })),
    ];
  }, [rooms, t, lang]);

  const visibleRooms = useMemo(
    () =>
      rooms.filter((r) => {
        const matchStatus = filter === 'all' || r.status === filter;
        const matchBuilding = buildingFilter === 'all' || r.building === buildingFilter;
        const matchType = matchRoomCategory(r.roomType, typeFilter);
        return matchStatus && matchBuilding && matchType;
      }),
    [rooms, filter, buildingFilter, typeFilter],
  );

  // Candidates from pending/approved registrations for quick-assign in Drawer
  const candidateRegistrations = useMemo(
    () => registrations.filter((reg) => reg.status === 'pending' || reg.status === 'approved'),
    [registrations],
  );

  const openAddModal = () => {
    setEditingRoom(null);
    setBuilding(import.meta.env.MODE === 'staging' ? 'Tòa A' : '');
    setRoomCode('');
    setRoomType('PHÒNG 4 GIƯỜNG • TIÊU CHUẨN');
    setMonthlyPrice('800000');
    setCapacity('4');
    setModalOpen(true);
  };

  const openEditModal = (room: DormRoom) => {
    setEditingRoom(room);
    setBuilding(room.building);
    setRoomCode(room.roomCode);
    setRoomType(room.roomType);
    setMonthlyPrice(String(room.monthlyPrice ?? 800000));
    setCapacity(String(room.capacity));
    setModalOpen(true);
  };

  const handleRoomTypePresetChange = (nextType: string) => {
    setRoomType(nextType);
    const preset = ROOM_TYPE_PRESETS[nextType];
    if (preset) {
      setMonthlyPrice(String(preset.price));
      if (!editingRoom) {
        setCapacity(String(preset.defaultCapacity));
      }
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!building.trim()) errs.building = t('common.errRequired');
    if (roomCode.trim().length < 2) errs.roomCode = t('rooms.errRoomCodeMin');
    const parsedCap = Number(capacity);
    if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 12) {
      errs.capacity = t('rooms.errCapacityRange');
    }
    const parsedPrice = monthlyPrice.trim() ? Number(monthlyPrice) : 800000;
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      errs.monthlyPrice = t('common.errNonNegative');
    }
    if (Object.keys(errs).length > 0) {
      setRoomFormErrors(errs);
      return;
    }
    setRoomFormErrors({});
    const cap = parsedCap;
    const price = parsedPrice;
    const amenities = ROOM_TYPE_PRESETS[roomType]?.amenities ?? ['Giường tầng', 'Wi-Fi'];

    if (editingRoom) {
      onUpdateRoom?.(editingRoom.id, {
        building,
        roomCode: roomCode.trim(),
        roomType,
        monthlyPrice: price,
        capacity: cap,
        amenities,
      });
      toast.success(t('rooms.toastUpdated', { room: roomCode.trim() }));
    } else {
      try {
        await onAddRoom({
          building,
          roomCode: roomCode.trim(),
          roomType,
          monthlyPrice: price,
          amenities,
          status: 'available',
          capacity: cap,
          occupied: 0,
          occupants: [],
        });
      } catch {
        toast.error(t('rooms.createFailed'));
        return;
      }
      toast.success(t('rooms.toastCreated', { room: roomCode.trim(), capacity: cap }));
    }

    setModalOpen(false);
    setEditingRoom(null);
  };

  const handleToggleMaintenanceAction = (room: DormRoom) => {
    if (room.status !== 'maintenance' && room.occupied > 0) {
      toast.error(t('rooms.toastMaintenanceBlocked', { room: room.roomCode }));
      return;
    }
    onToggleMaintenance?.(room.id);
    toast.success(
      room.status === 'maintenance'
        ? t('rooms.toastActivated', { room: room.roomCode })
        : t('rooms.toastSetMaintenance', { room: room.roomCode }),
    );
  };

  const handleAssignSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawer || drawer.mode !== 'assign' || !assignName.trim()) return;
    const displayName = assignCode.trim()
      ? `${assignName.trim()} (${assignCode.trim().toUpperCase()})`
      : assignName.trim();
    onAssignStudent?.(drawer.room.id, displayName, drawer.bedCode);
    toast.success(
      t('rooms.toastAssigned', {
        name: assignName.trim(),
        room: `${drawer.room.roomCode} (${drawer.bedCode})`,
      }),
    );
    setAssignName('');
    setAssignCode('');
    setDrawer(null);
  };

  const handleOpenOccupiedDrawer = (
    room: DormRoom,
    bedCode: string,
    occupantName: string,
  ) => {
    const otherAvailable = rooms.filter(
      (r) => r.id !== room.id && r.status === 'available' && r.occupied < r.capacity,
    );
    setTransferRoomId(otherAvailable[0]?.id ?? '');
    setDrawer({ mode: 'occupied', room, bedCode, occupantName });
  };

  const handleTransferFromDrawer = () => {
    if (!drawer || drawer.mode !== 'occupied' || !transferRoomId) return;
    const dest = rooms.find((r) => r.id === transferRoomId);
    if (!dest) return;
    onTransferOccupant?.(drawer.room.id, drawer.occupantName, transferRoomId);
    toast.success(
      t('rooms.toastBedTransferred', {
        name: drawer.occupantName,
        room: dest.roomCode,
      }),
    );
    setDrawer(null);
  };

  const handleCheckoutFromDrawer = (matchedResident?: Resident) => {
    if (!drawer || drawer.mode !== 'occupied') return;
    if (matchedResident && matchedResident.feeStatus !== 'paid') {
      toast.error(t('residents.toastCheckoutBlockedDebt', { name: drawer.occupantName }));
      return;
    }
    onCheckoutOccupant?.(drawer.room.id, drawer.occupantName);
    toast.success(
      t('rooms.toastBedCheckedOut', {
        name: drawer.occupantName,
        room: drawer.room.roomCode,
      }),
    );
    setDrawer(null);
  };

  const listColumns: TableColumn<DormRoom>[] = [
    {
      key: 'room',
      header: t('rooms.fieldRoomCode'),
      render: (room) => (
        <div className="stack-col">
          <span className="cell-primary">{localizeLabel(room.roomCode, lang)}</span>
          <span className="cell-sub">{localizeLabel(room.building, lang)}</span>
        </div>
      ),
    },
    {
      key: 'type',
      header: t('rooms.fieldRoomType'),
      render: (room) => (
        <div className="stack-col">
          <span className="cell-primary">{localizeLabel(room.roomType, lang)}</span>
          <div className="room-amenities">
            {(room.amenities ?? []).map((tag) => (
              <span key={tag} className="amenity-tag">
                {localizeLabel(tag, lang)}
              </span>
            ))}
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: t('rooms.fieldPrice'),
      render: (room) => (
        <span className="cell-primary tabular-nums">
          {formatPrice(room.monthlyPrice)}/{t('rooms.perMonthShort')}
        </span>
      ),
    },
    {
      key: 'occupancy',
      header: t('rooms.occupancyCol'),
      render: (room) => (
        <span className="cell-primary tabular-nums">
          {t('rooms.bedCount', { occupied: room.occupied, capacity: room.capacity })}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('billing.colStatus'),
      render: (room) => (
        <Badge tone={roomStatusTone[room.status]} variant="chip">
          <span className={`status-dot status-dot--${roomStatusTone[room.status]}`} />
          {t(`roomStatus.${room.status}`)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t('residents.colActions'),
      align: 'right',
      render: (room) => import.meta.env.MODE !== 'staging' ? null : (
        <div className="table-action-group">
          {room.status === 'available' && room.occupied < room.capacity && (
            <Button
              size="sm"
              variant="outline"
              icon={<UserPlus size={14} />}
              onClick={() =>
                setDrawer({
                  mode: 'assign',
                  room,
                  bedCode: `G-0${room.occupied + 1}`,
                })
              }
            >
              {t('rooms.quickAssignBtn')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            icon={<Pencil size={14} />}
            onClick={() => openEditModal(room)}
            aria-label={t('rooms.actionEditRoom')}
          />
        </div>
      ),
    },
  ];

  const matchedResidentForDrawer = useMemo(() => {
    if (!drawer || drawer.mode !== 'occupied') return undefined;
    return residents.find(
      (r) =>
        r.name.toLowerCase() === drawer.occupantName.toLowerCase() ||
        drawer.occupantName.toLowerCase().includes(r.name.toLowerCase()),
    );
  }, [drawer, residents]);

  const availableTransferTargets = useMemo(() => {
    if (!drawer || drawer.mode !== 'occupied') return [];
    return rooms
      .filter(
        (r) =>
          r.id !== drawer.room.id && r.status === 'available' && r.occupied < r.capacity,
      )
      .map((r) => ({
        value: r.id,
        label: `${r.building} • ${r.roomCode} (${r.capacity - r.occupied}/${r.capacity} ${t('residents.freeBedsShort')})`,
      }));
  }, [drawer, rooms, t]);

  return (
    <>
      {/* Quick Capacity Summary Bar */}
      <Card className="room-summary-bar">
        <div className="room-summary-bar__group">
          <span className="room-summary-chip">
            <Building2 size={14} />
            <span className="tabular-nums">
              {t('rooms.summaryTotal', {
                rooms: summary.totalRooms,
                beds: summary.totalBeds,
              })}
            </span>
          </span>
          <span className="room-summary-divider" aria-hidden="true" />
          <span className="room-summary-chip">
            <span className="status-dot status-dot--info" />
            <span className="tabular-nums">
              {t('rooms.summaryOccupied', { count: summary.occupiedBeds })}
            </span>
          </span>
          <span className="room-summary-chip">
            <span className="status-dot status-dot--success" />
            <span className="tabular-nums">
              {t('rooms.summaryAvailable', { count: summary.availableBeds })}
            </span>
          </span>
          <span className="room-summary-chip">
            <span className="status-dot status-dot--warning" />
            <span className="tabular-nums">
              {t('rooms.summaryMaintenance', { count: summary.maintenanceBeds })}
            </span>
          </span>
        </div>

        <div className="view-mode-switch" role="group" aria-label={t('rooms.viewModeAria')}>
          <button
            type="button"
            className={`view-mode-switch__btn ${viewMode === 'grid' ? 'view-mode-switch__btn--active' : ''}`}
            onClick={() => setViewMode('grid')}
            title={t('rooms.gridView')}
          >
            <LayoutGrid size={15} />
            <span>{t('rooms.gridView')}</span>
          </button>
          <button
            type="button"
            className={`view-mode-switch__btn ${viewMode === 'list' ? 'view-mode-switch__btn--active' : ''}`}
            onClick={() => setViewMode('list')}
            title={t('rooms.listView')}
          >
            <List size={15} />
            <span>{t('rooms.listView')}</span>
          </button>
        </div>
      </Card>

      {/* Filter & Actions Toolbar */}
      <div className="section-head section-head--flush room-toolbar">
        <div className="toolbar-actions">
          <SegmentedTabs
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: t('rooms.all') },
              { value: 'available', label: t('rooms.available') },
              { value: 'full', label: t('rooms.full') },
              { value: 'maintenance', label: t('rooms.maintenance') },
            ]}
          />

          <Select
            aria-label={t('rooms.filterBuildingAria')}
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            options={buildingOptions}
          />

          <Select
            aria-label={t('rooms.filterTypeAria')}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as RoomTypeCategory)}
            options={[
              { value: 'all', label: t('rooms.allTypes') },
              { value: 'standard', label: t('rooms.typeStandard') },
              { value: 'ac', label: t('rooms.typeAc') },
              { value: 'service', label: t('rooms.typeService') },
            ]}
          />
        </div>

        <Button icon={<Plus size={15} />} onClick={openAddModal}>
          {t('rooms.addRoom')}
        </Button>
      </div>

      {/* Room Cards Grid OR List Table */}
      {viewMode === 'list' ? (
        <DataTable
          columns={listColumns}
          rows={visibleRooms}
          getRowKey={(r) => r.id}
          headerStyle="uppercase"
        />
      ) : (
        <div ref={gridRef} className="classes-grid">
          {visibleRooms.map((room) => {
            const fillPct = Math.min(
              100,
              Math.round((room.occupied / Math.max(1, room.capacity)) * 100),
            );
            const hasAc = room.roomType.toUpperCase().includes('MÁY LẠNH');
            const isService = room.roomType.toUpperCase().includes('DỊCH VỤ');

            return (
              <Card
                key={room.id}
                className={`class-card class-card--interactive class-card--status-${room.status}`}
              >
                <div className="class-card__head">
                  <div className="stack-col">
                    <span className="section-title">
                      {localizeLabel(room.roomCode, lang)}
                    </span>
                    <span className="class-card__program">
                      {localizeLabel(room.building, lang)} •{' '}
                      {localizeLabel(room.roomType, lang)}
                    </span>
                  </div>

                  <div className="class-card__head-right">
                    <Badge tone={roomStatusTone[room.status]} variant="chip">
                      {t(`roomStatus.${room.status}`)}
                    </Badge>

                    {import.meta.env.MODE === 'staging' && <DropdownMenu.Root>
                      <DropdownMenu.Trigger asChild>
                        <button
                          type="button"
                          className="room-menu-btn"
                          aria-label={t('common.options')}
                        >
                          <MoreVertical size={15} />
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          className="radix-dropdown"
                          align="end"
                          sideOffset={6}
                        >
                          <DropdownMenu.Item
                            className="radix-dropdown__item"
                            onSelect={() => handleToggleMaintenanceAction(room)}
                          >
                            {room.status === 'maintenance' ? (
                              <Power size={14} />
                            ) : (
                              <Wrench size={14} />
                            )}
                            <span>
                              {room.status === 'maintenance'
                                ? t('rooms.actionSetActive')
                                : t('rooms.actionSetMaintenance')}
                            </span>
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            className="radix-dropdown__item"
                            onSelect={() => openEditModal(room)}
                          >
                            <Pencil size={14} />
                            <span>{t('rooms.actionEditRoom')}</span>
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>}
                  </div>
                </div>

                {/* Price & Amenity Tags */}
                <div className="room-meta-strip">
                  <span className="room-price tabular-nums">
                    {formatPrice(room.monthlyPrice)}
                    <span className="room-price__unit">/{t('rooms.perMonthShort')}</span>
                  </span>
                  <div className="room-amenities">
                    {hasAc && (
                      <span className="amenity-tag amenity-tag--info">
                        <Snowflake size={11} /> {t('rooms.typeAc')}
                      </span>
                    )}
                    {isService && (
                      <span className="amenity-tag amenity-tag--indigo">
                        <Sparkles size={11} /> {t('rooms.typeService')}
                      </span>
                    )}
                    {!hasAc && !isService && (
                      <span className="amenity-tag">
                        <BedDouble size={11} /> {t('rooms.typeStandard')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="room-progress" aria-hidden="true">
                  <div
                    className={`room-progress__bar room-progress__bar--${room.status}`}
                    style={{ width: `${room.status === 'maintenance' ? 100 : fillPct}%` }}
                  />
                </div>

                {/* Interactive Bed Slots */}
                <div className="class-card__slots">
                  {room.status === 'maintenance' ? (
                    <div className="maintenance-slot-banner">
                      <span className="class-slot class-slot--paused">
                        <Wrench size={16} />
                      </span>
                      <span className="cell-sub">{t('rooms.maintenanceNotice')}</span>
                    </div>
                  ) : (
                    Array.from({ length: room.capacity }).map((_, idx) => {
                      const filled = idx < room.occupied;
                      const bedCode = `G-0${idx + 1}`;
                      const occupantName = room.occupants[idx];

                      if (filled && occupantName) {
                        return (
                          <button
                            key={bedCode}
                            type="button"
                            className="bed-tile bed-tile--filled"
                            title={`${bedCode}: ${occupantName}`}
                            onClick={() =>
                              handleOpenOccupiedDrawer(room, bedCode, occupantName)
                            }
                          >
                            <span className="bed-tile__avatar">
                              {getInitials(occupantName)}
                            </span>
                            <span className="bed-tile__code tabular-nums">{bedCode}</span>
                          </button>
                        );
                      }

                      return (
                        <button
                          key={bedCode}
                          type="button"
                          className="bed-tile bed-tile--available"
                          disabled={import.meta.env.MODE !== 'staging'}
                          title={import.meta.env.MODE === 'staging' ? t('rooms.clickToAssign', { bed: bedCode }) : bedCode}
                          onClick={() => {
                            setDrawer({ mode: 'assign', room, bedCode });
                            setAssignName('');
                            setAssignCode('');
                          }}
                        >
                          <Plus size={14} />
                          <span className="bed-tile__code tabular-nums">{bedCode}</span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="class-reps">
                  <span className="class-reps__title">
                    {t('rooms.occupants')} (
                    {t('rooms.bedCount', {
                      occupied: room.occupied,
                      capacity: room.capacity,
                    })}
                    )
                  </span>
                  {room.occupants.length === 0 ? (
                    <span className="cell-sub">{t('rooms.noOccupants')}</span>
                  ) : (
                    room.occupants.map((person, idx) => (
                      <button
                        key={`${person}-${idx}`}
                        type="button"
                        className="class-reps__row class-reps__row--clickable"
                        onClick={() =>
                          handleOpenOccupiedDrawer(room, `G-0${idx + 1}`, person)
                        }
                      >
                        <Avatar name={person} size="sm" />
                        <span>{person}</span>
                        <span className="class-reps__bed tabular-nums">
                          G-0{idx + 1}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Animated Slide-over Drawer (Assign Empty Bed OR Inspect/Transfer/Checkout Occupied Bed) */}
      <AnimatePresence>
        {drawer && (
          <motion.div
            key="room-bed-drawer"
            className="ui-drawer-backdrop"
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setDrawer(null)}
          >
            <motion.aside
              className="ui-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              {drawer.mode === 'assign' ? (
                <>
                  <div className="ui-drawer__header">
                    <div className="stack-col">
                      <h3 className="ui-modal__title">{t('rooms.drawerTitle')}</h3>
                      <span className="cell-sub tabular-nums">
                        {drawer.room.building} • {drawer.room.roomCode} • {drawer.bedCode}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDrawer(null)}
                      aria-label={t('common.close')}
                    >
                      <X size={16} />
                    </Button>
                  </div>

                  <form className="ui-drawer__body" onSubmit={handleAssignSubmit}>
                    <div className="drawer-summary-box">
                      <div className="drawer-summary-box__icon">
                        <BedDouble size={20} />
                      </div>
                      <div className="stack-col">
                        <span className="cell-primary">
                          {drawer.room.roomCode} — {drawer.bedCode}
                        </span>
                        <span className="cell-sub">
                          {formatPrice(drawer.room.monthlyPrice)}/{t('rooms.perMonthShort')} •{' '}
                          {t('rooms.bedCount', {
                            occupied: drawer.room.occupied,
                            capacity: drawer.room.capacity,
                          })}
                        </span>
                      </div>
                    </div>

                    {candidateRegistrations.length > 0 && (
                      <div className="stack-col" style={{ gap: 8 }}>
                        <span className="class-reps__title">
                          {t('rooms.waitingCandidates')}
                        </span>
                        <div className="candidate-list">
                          {candidateRegistrations.map((reg) => (
                            <button
                              key={reg.id}
                              type="button"
                              className="candidate-chip"
                              onClick={() => {
                                setAssignName(reg.studentName);
                                setAssignCode(reg.studentCode);
                              }}
                            >
                              <Avatar name={reg.studentName} size="sm" />
                              <div className="stack-col" style={{ alignItems: 'flex-start' }}>
                                <span className="cell-primary">{reg.studentName}</span>
                                <span className="cell-sub tabular-nums">
                                  {reg.studentCode} • {reg.preferredBuilding}
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <Input
                      id="assign-student-name"
                      label={t('rooms.assignNameLabel')}
                      placeholder={t('residents.fieldNamePlaceholder')}
                      value={assignName}
                      onChange={(e) => setAssignName(e.target.value)}
                      required
                      autoFocus
                    />

                    <Input
                      id="assign-student-code"
                      label={t('rooms.assignCodeLabel')}
                      placeholder={t('residents.fieldCodePlaceholder')}
                      value={assignCode}
                      onChange={(e) => setAssignCode(e.target.value)}
                    />

                    <div className="ui-drawer__footer">
                      <Button variant="outline" onClick={() => setDrawer(null)}>
                        {t('common.cancel')}
                      </Button>
                      <Button type="submit" icon={<UserPlus size={15} />}>
                        {t('rooms.confirmAssign')}
                      </Button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  <div className="ui-drawer__header">
                    <div className="stack-row">
                      <Avatar name={drawer.occupantName} size="md" />
                      <div className="stack-col">
                        <h3 className="ui-modal__title">{drawer.occupantName}</h3>
                        <span className="cell-sub tabular-nums">
                          {drawer.room.building} • {drawer.room.roomCode} • {drawer.bedCode}
                        </span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDrawer(null)}
                      aria-label={t('common.close')}
                    >
                      <X size={16} />
                    </Button>
                  </div>

                  <div className="ui-drawer__body">
                    <div className="drawer-info-card">
                      <div className="drawer-info-row">
                        <span className="drawer-info-label">{t('residents.fieldCode')}</span>
                        <span className="cell-primary tabular-nums">
                          {matchedResidentForDrawer?.studentCode ?? '—'}
                        </span>
                      </div>
                      <div className="drawer-info-row">
                        <span className="drawer-info-label">{t('residents.colPhone')}</span>
                        <span className="cell-primary tabular-nums">
                          {matchedResidentForDrawer?.phone ?? '—'}
                        </span>
                      </div>
                      <div className="drawer-info-row">
                        <span className="drawer-info-label">{t('residents.colFee')}</span>
                        <Badge
                          tone={
                            feeToneMap[matchedResidentForDrawer?.feeStatus ?? 'paid']
                          }
                        >
                          <span
                            className={`status-dot status-dot--${feeToneMap[matchedResidentForDrawer?.feeStatus ?? 'paid']}`}
                          />
                          {t(
                            `invoiceStatus.${matchedResidentForDrawer?.feeStatus ?? 'paid'}`,
                          )}
                        </Badge>
                      </div>
                    </div>

                    {availableTransferTargets.length > 0 && (
                      <div className="drawer-transfer-box">
                        <Select
                          id="drawer-transfer-target"
                          label={t('rooms.transferToRoom')}
                          value={transferRoomId}
                          onChange={(e) => setTransferRoomId(e.target.value)}
                          options={availableTransferTargets}
                        />
                        <Button
                          variant="secondary"
                          fullWidth
                          icon={<ArrowRightLeft size={15} />}
                          onClick={handleTransferFromDrawer}
                        >
                          {t('rooms.confirmTransferBed')}
                        </Button>
                      </div>
                    )}

                    <div className="ui-drawer__footer">
                      <Button variant="outline" onClick={() => setDrawer(null)}>
                        {t('common.close')}
                      </Button>
                      <Button
                        variant="dark"
                        icon={<LogOut size={15} />}
                        onClick={() => handleCheckoutFromDrawer(matchedResidentForDrawer)}
                      >
                        {t('residents.actionCheckout')}
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Room Modal */}
      <Modal
        open={modalOpen}
        title={editingRoom ? t('rooms.modalEditTitle') : t('rooms.modalTitle')}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="add-room-form">
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="add-room-form" className="form-grid" noValidate onSubmit={handleSaveRoom}>
          <div className="settings-grid-2">
            <div className="stack-col">
              {import.meta.env.MODE !== 'staging' ? (
                <Input
                  id="room-building"
                  label={t('rooms.fieldBuilding')}
                  value={building}
                  onChange={(e) => {
                    setBuilding(e.target.value);
                    if (roomFormErrors.building) {
                      setRoomFormErrors((prev) => ({ ...prev, building: '' }));
                    }
                  }}
                />
              ) : (
                <Select
                  id="room-building"
                  label={t('rooms.fieldBuilding')}
                  value={building}
                  onChange={(e) => setBuilding(e.target.value)}
                  options={[
                    { value: 'Tòa A', label: localizeLabel('Tòa A', lang) },
                    { value: 'Tòa B', label: localizeLabel('Tòa B', lang) },
                  ]}
                />
              )}
              {roomFormErrors.building && (
                <span className="field-error">{roomFormErrors.building}</span>
              )}
            </div>
            <div className="stack-col">
              <Input
                id="room-code"
                label={t('rooms.fieldRoomCode')}
                placeholder={t('rooms.fieldRoomCodePlaceholder')}
                value={roomCode}
                onChange={(e) => {
                  setRoomCode(e.target.value);
                  if (roomFormErrors.roomCode) {
                    setRoomFormErrors((prev) => ({ ...prev, roomCode: '' }));
                  }
                }}
              />
              {roomFormErrors.roomCode && (
                <span className="field-error">{roomFormErrors.roomCode}</span>
              )}
            </div>
          </div>
          <Select
            id="room-type"
            label={t('rooms.fieldRoomType')}
            value={roomType}
            onChange={(e) => handleRoomTypePresetChange(e.target.value)}
            options={[
              {
                value: 'PHÒNG 4 GIƯỜNG • TIÊU CHUẨN',
                label: `${localizeLabel('Phòng 4 giường • Tiêu chuẩn', lang)} (800.000đ/${t('rooms.perMonthShort')})`,
              },
              {
                value: 'PHÒNG 4 GIƯỜNG • MÁY LẠNH',
                label: `${localizeLabel('Phòng 4 giường • Máy lạnh', lang)} (1.100.000đ/${t('rooms.perMonthShort')})`,
              },
              {
                value: 'PHÒNG 2 GIƯỜNG • DỊCH VỤ',
                label: `${localizeLabel('Phòng 2 giường • Dịch vụ', lang)} (1.500.000đ/${t('rooms.perMonthShort')})`,
              },
            ]}
          />
          <div className="settings-grid-2">
            <div className="stack-col">
              <Input
                id="room-price"
                type="number"
                min={0}
                step={50000}
                label={t('rooms.fieldPrice')}
                value={monthlyPrice}
                onChange={(e) => {
                  setMonthlyPrice(e.target.value);
                  if (roomFormErrors.monthlyPrice) {
                    setRoomFormErrors((prev) => ({ ...prev, monthlyPrice: '' }));
                  }
                }}
              />
              {roomFormErrors.monthlyPrice && (
                <span className="field-error">{roomFormErrors.monthlyPrice}</span>
              )}
            </div>
            <div className="stack-col">
              <Input
                id="room-capacity"
                type="number"
                min={editingRoom ? Math.max(1, editingRoom.occupied) : 1}
                max={12}
                label={t('rooms.fieldCapacity')}
                value={capacity}
                onChange={(e) => {
                  setCapacity(e.target.value);
                  if (roomFormErrors.capacity) {
                    setRoomFormErrors((prev) => ({ ...prev, capacity: '' }));
                  }
                }}
              />
              {roomFormErrors.capacity && (
                <span className="field-error">{roomFormErrors.capacity}</span>
              )}
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
