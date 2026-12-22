import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BarChartCard } from '../components/charts/BarChartCard';
import { Avatar, Badge, Button, Card, LoadingSkeleton } from '../components/ui';
import { revenueChartByPeriod } from '../data/mockData';
import { localizeLabel } from '../i18n/localizeData';
import { daysSinceVn, formatMoney } from '../lib/format';
import type { RegistrationDto, RoomDto } from '../types/dorm';
import { pendingQueue } from './registrationQueue';
import './features.css';

export interface DashboardViewProps {
  rooms: RoomDto[] | null;
  registrations: RegistrationDto[] | null;
}

interface BedCount {
  occupied: number;
  free: number;
  maintenance: number;
}

const emptyCount = (): BedCount => ({ occupied: 0, free: 0, maintenance: 0 });
const total = (c: BedCount) => c.occupied + c.free + c.maintenance;

/** A free bed in a room closed for maintenance cannot be assigned, so it counts as maintenance, as on the room map. */
function countBeds(room: RoomDto, into: BedCount) {
  for (const bed of room.beds) {
    if (bed === 'occupied') into.occupied += 1;
    else if (bed === 'maintenance' || room.roomMaintenance) into.maintenance += 1;
    else into.free += 1;
  }
}

/** ADMIN home: what needs a decision today, then how full the dorm is. */
export function DashboardView({ rooms, registrations }: DashboardViewProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const beds = useMemo(() => {
    const all = emptyCount();
    const buildings = new Map<string, BedCount & { code: string; name: string; zones: Set<string> }>();
    const types = new Map<string, BedCount & { type: string; priceFrom: number; priceTo: number }>();
    let closedRooms = 0;
    for (const room of rooms ?? []) {
      if (room.roomMaintenance) closedRooms += 1;
      countBeds(room, all);
      const b = buildings.get(room.buildingId)
        ?? { ...emptyCount(), code: room.buildingCode, name: room.buildingName, zones: new Set<string>() };
      countBeds(room, b);
      if (room.genderType) b.zones.add(room.genderType);
      buildings.set(room.buildingId, b);
      const ty = types.get(room.roomType)
        ?? { ...emptyCount(), type: room.roomType, priceFrom: room.monthlyPrice, priceTo: room.monthlyPrice };
      countBeds(room, ty);
      ty.priceFrom = Math.min(ty.priceFrom, room.monthlyPrice);
      ty.priceTo = Math.max(ty.priceTo, room.monthlyPrice);
      types.set(room.roomType, ty);
    }
    return {
      all,
      closedRooms,
      buildings: [...buildings.values()].sort((a, b) => a.code.localeCompare(b.code)),
      types: [...types.values()].sort((a, b) => a.priceFrom - b.priceFrom),
    };
  }, [rooms]);

  const queue = useMemo(() => pendingQueue(registrations ?? []), [registrations]);
  const needsBed = (registrations ?? []).filter((r) => r.needsBed).length;
  const oldestWait = queue.reduce((max, r) => (r.submittedAt ? Math.max(max, daysSinceVn(r.submittedAt)) : max), 0);

  if (!rooms || !registrations) return <LoadingSkeleton rows={6} />;

  const bedTotal = total(beds.all);
  const occupancy = Math.round((beds.all.occupied / Math.max(1, bedTotal)) * 100);
  const openRegistrations = (state?: object) => navigate('/admin/registrations', { state });

  return (
    <div className="dash">
      <Card className="dash-todo">
        <button type="button" className="dash-todo__cell" onClick={() => openRegistrations()}>
          <span className="dash-todo__label">{t('dashboard.todoPending')}</span>
          <span className={`dash-todo__value${queue.length ? ' is-hot' : ''}`}>{queue.length}</span>
          <span className="dash-todo__hint">
            {queue.length === 0 ? t('dashboard.todoPendingNone')
              : oldestWait > 0 ? t('dashboard.todoOldest', { count: oldestWait }) : t('dashboard.todoToday')}
          </span>
          <ArrowRight className="dash-todo__go" size={16} aria-hidden="true" />
        </button>
        <button type="button" className="dash-todo__cell" onClick={() => openRegistrations({ tab: 'needsBed' })}>
          <span className="dash-todo__label">{t('dashboard.todoNeedsBed')}</span>
          <span className={`dash-todo__value${needsBed ? ' is-hot' : ''}`}>{needsBed}</span>
          <span className="dash-todo__hint">{t('dashboard.todoNeedsBedHint')}</span>
          <ArrowRight className="dash-todo__go" size={16} aria-hidden="true" />
        </button>
        <button type="button" className="dash-todo__cell" onClick={() => navigate('/admin/rooms')}>
          <span className="dash-todo__label">{t('dashboard.todoMaintenance')}</span>
          <span className="dash-todo__value">{beds.all.maintenance}</span>
          <span className="dash-todo__hint">{t('dashboard.todoClosedRooms', { count: beds.closedRooms })}</span>
          <ArrowRight className="dash-todo__go" size={16} aria-hidden="true" />
        </button>
      </Card>

      <div className="dash-grid">
        <Card className="section-card">
          <div className="dash-occ__head">
            <h2 className="section-title">{t('dashboard.occupancyTitle')}</h2>
            <div className="dash-occ__figure">
              <span className="dash-occ__pct tabular-nums">{occupancy}%</span>
              <span className="dash-occ__sub tabular-nums">
                {t('dashboard.occupiedOf', { occupied: beds.all.occupied, total: bedTotal })}
              </span>
            </div>
          </div>
          <BedBar count={beds.all} thick />
          <ul className="dash-legend">
            <li><i className="dash-dot dash-dot--occupied" />{t('dashboard.legendOccupied')} <b className="tabular-nums">{beds.all.occupied}</b></li>
            <li><i className="dash-dot dash-dot--free" />{t('dashboard.legendFree')} <b className="tabular-nums">{beds.all.free}</b></li>
            <li><i className="dash-dot dash-dot--maintenance" />{t('dashboard.legendMaintenance')} <b className="tabular-nums">{beds.all.maintenance}</b></li>
          </ul>
          <div className="dash-buildings">
            {beds.buildings.map((b) => (
              <div key={b.code} className="dash-building">
                <div className="dash-building__name">
                  <span className="cell-primary">{t('dorm.buildingLabel', { code: b.code })}</span>
                  {b.zones.size === 1 && <span className="cell-sub">{t(`dorm.zone.${[...b.zones][0]}`)}</span>}
                </div>
                <BedBar count={b} />
                <span className="dash-building__num tabular-nums">{b.occupied}/{total(b)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="section-card">
          <h2 className="section-title dash-types__title">{t('dashboard.freeByType')}</h2>
          <div className="dash-types">
            {beds.types.map((ty) => (
              <div key={ty.type} className="dash-type">
                <div className="stack-col">
                  <span className="cell-primary">{t(`dorm.roomType.${ty.type}`, { defaultValue: ty.type })}</span>
                  <span className="cell-sub tabular-nums">
                    {ty.priceFrom === ty.priceTo ? formatMoney(ty.priceFrom) : `${formatMoney(ty.priceFrom)} – ${formatMoney(ty.priceTo)}`}
                  </span>
                </div>
                <span className={`dash-type__free tabular-nums${ty.free === 0 ? ' is-full' : ''}`}>
                  {ty.free === 0 ? t('dashboard.typeFull') : t('dashboard.typeFree', { count: ty.free })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="section-card">
        <div className="section-head">
          <h2 className="section-title">{t('dashboard.queueTitle')}</h2>
          {queue.length > 0 && (
            <button type="button" className="text-link-btn" onClick={() => openRegistrations()}>{t('common.viewAll')}</button>
          )}
        </div>
        {queue.length === 0 ? (
          <p className="cell-sub">{t('dashboard.todoPendingNone')}</p>
        ) : (
          <div className="divided-list">
            {queue.slice(0, 5).map((reg) => {
              const wait = reg.submittedAt ? daysSinceVn(reg.submittedAt) : 0;
              return (
                <div key={reg.id} className="divided-list__item dash-queue__item">
                  <div className="stack-row">
                    <Avatar name={reg.studentName} />
                    <div className="stack-col">
                      <span className="cell-primary">{reg.studentName}</span>
                      <span className="cell-sub">
                        {reg.studentCode} • {t('dorm.buildingLabel', { code: reg.buildingCode })} •{' '}
                        {t(`dorm.roomType.${reg.desiredRoomType}`, { defaultValue: reg.desiredRoomType })} • {reg.semester}
                      </span>
                    </div>
                  </div>
                  <div className="stack-row dash-queue__side">
                    {reg.priorityGroup !== 'NONE' && <Badge tone="info">{t(`dorm.priority.${reg.priorityGroup}`)}</Badge>}
                    <span className="cell-sub tabular-nums">
                      {wait > 0 ? t('dashboard.waitDays', { count: wait }) : t('dashboard.waitToday')}
                    </span>
                    <Button size="sm" variant="outline" onClick={() => openRegistrations({ review: reg.id })}>
                      {t('dashboard.review')}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {import.meta.env.MODE === 'staging' && <SampleRevenueChart />}
    </div>
  );
}

/** Sample figures, rendered on staging only so they stay out of the production bundle. */
function SampleRevenueChart() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const chartData = useMemo(
    () => Object.fromEntries(Object.entries(revenueChartByPeriod).map(([key, rows]) => [
      key,
      rows.map((row) => ({ ...row, label: localizeLabel(row.label, lang) })),
    ])),
    [lang],
  );
  return (
    <BarChartCard
      title={t('dashboard.revenueChartTitle')}
      dataByPeriod={chartData}
      periodOptions={[
        { value: '6m', label: t('dashboard.period6m') },
        { value: '12m', label: t('dashboard.period12m') },
      ]}
      periodAriaLabel={t('dashboard.periodAria')}
      unitLabel={t('common.millionUnit')}
      primarySeriesLabel={t('dashboard.seriesRoomFee')}
      secondarySeriesLabel={t('dashboard.seriesUtilityFee')}
      totalLabel={t('dashboard.seriesTotal')}
    />
  );
}

/** One stacked bar in the room map's colours: occupied, free, maintenance. */
function BedBar({ count, thick = false }: { count: BedCount; thick?: boolean }) {
  const sum = Math.max(1, total(count));
  return (
    <div className={`dash-bar${thick ? ' dash-bar--thick' : ''}`} aria-hidden="true">
      {(['occupied', 'free', 'maintenance'] as const).map((key) => count[key] > 0 && (
        <span key={key} className={`dash-bar__seg dash-bar__seg--${key}`} style={{ flexGrow: count[key] / sum }} />
      ))}
    </div>
  );
}
