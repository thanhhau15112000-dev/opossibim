import { useState } from 'react';
import { Plus, User, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
import type { DormRoom, RoomFilter } from '../types/student';
import './features.css';

export interface ClassesViewProps {
  rooms: DormRoom[];
  onAddRoom: (room: Omit<DormRoom, 'id'>) => void;
}

const roomStatusTone: Record<DormRoom['status'], BadgeTone> = {
  available: 'success',
  full: 'info',
  maintenance: 'warning',
};

export function ClassesView({ rooms, onAddRoom }: ClassesViewProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<RoomFilter>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [building, setBuilding] = useState('Tòa A');
  const [roomCode, setRoomCode] = useState('');
  const [roomType, setRoomType] = useState('PHÒNG 4 GIƯỜNG • TIÊU CHUẨN');
  const [capacity, setCapacity] = useState('4');

  const visibleRooms = rooms.filter((r) => filter === 'all' || r.status === filter);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) return;
    const cap = Math.max(1, Number(capacity) || 4);
    onAddRoom({
      building,
      roomCode: roomCode.trim(),
      roomType,
      status: 'available',
      capacity: cap,
      occupied: 0,
      occupants: [],
    });
    setRoomCode('');
    setModalOpen(false);
  };

  return (
    <>
      <div className="section-head section-head--flush">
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

        <Button icon={<Plus size={15} />} onClick={() => setModalOpen(true)}>
          {t('rooms.addRoom')}
        </Button>
      </div>

      <div className="classes-grid">
        {visibleRooms.map((room) => (
          <Card key={room.id} className="class-card">
            <div className="class-card__head">
              <div className="stack-col">
                <span className="section-title">{room.roomCode}</span>
                <span className="class-card__program">
                  {room.building} • {room.roomType}
                </span>
              </div>
              <Badge tone={roomStatusTone[room.status]} variant="chip">
                {t(`roomStatus.${room.status}`)}
              </Badge>
            </div>

            <div className="class-card__slots">
              {room.status === 'maintenance' ? (
                <span
                  className="class-slot class-slot--paused"
                  aria-label={t('rooms.maintenance')}
                >
                  <Wrench size={16} />
                </span>
              ) : (
                Array.from({ length: room.capacity }).map((_, idx) => {
                  const filled = idx < room.occupied;
                  return (
                    <span
                      key={idx}
                      className={`class-slot ${filled ? 'class-slot--filled' : ''}`}
                      title={filled ? 'Giường đã có người ở' : 'Giường trống'}
                    >
                      <User size={16} />
                    </span>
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
                room.occupants.map((person) => (
                  <div key={person} className="class-reps__row">
                    <Avatar name={person} size="sm" />
                    <span>{person}</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title={t('rooms.modalTitle')}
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
        <form id="add-room-form" className="form-grid" onSubmit={handleSubmit}>
          <div className="settings-grid-2">
            <Select
              id="room-building"
              label={t('rooms.fieldBuilding')}
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              options={[
                { value: 'Tòa A', label: 'Tòa A' },
                { value: 'Tòa B', label: 'Tòa B' },
              ]}
            />
            <Input
              id="room-code"
              label={t('rooms.fieldRoomCode')}
              placeholder={t('rooms.fieldRoomCodePlaceholder')}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              required
            />
          </div>
          <div className="settings-grid-2">
            <Select
              id="room-type"
              label={t('rooms.fieldRoomType')}
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              options={[
                {
                  value: 'PHÒNG 4 GIƯỜNG • TIÊU CHUẨN',
                  label: 'Phòng 4 giường • Tiêu chuẩn',
                },
                {
                  value: 'PHÒNG 4 GIƯỜNG • MÁY LẠNH',
                  label: 'Phòng 4 giường • Máy lạnh',
                },
                {
                  value: 'PHÒNG 2 GIƯỜNG • DỊCH VỤ',
                  label: 'Phòng 2 giường • Dịch vụ',
                },
              ]}
            />
            <Input
              id="room-capacity"
              type="number"
              min={1}
              max={8}
              label={t('rooms.fieldCapacity')}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
