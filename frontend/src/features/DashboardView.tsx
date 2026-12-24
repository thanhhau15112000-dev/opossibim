import { useMemo, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlarmClock, ArrowLeftRight, ArrowRight, BedDouble, ClipboardList, Flame, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BarChartCard } from '../components/charts/BarChartCard';
import { Avatar, Badge, Button, Card, LoadingSkeleton } from '../components/ui';
import { useApiData } from '../hooks/useApiData';
import { localizeLabel } from '../i18n/localizeData';
import { daysSinceVn, formatDate, formatDateTime, formatMoney } from '../lib/format';
import type { DashboardSummaryDto, MaintenanceTicket, RegistrationDto, RoomDto } from '../types/dorm';
import { openQueue, STATUS_TONE } from './maintenanceQueue';
import { pendingQueue } from './registrationQueue';
import './features.css';

export interface DashboardViewProps {
  rooms: RoomDto[] | null;
  registrations: RegistrationDto[] | null;
  /** Null where the maintenance feature has no API yet, which is everywhere but staging. */
  tickets: MaintenanceTicket[] | null;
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
export function DashboardView({ rooms, registrations, tickets }: DashboardViewProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const navigate = useNavigate();
  const summary = useApiData<DashboardSummaryDto>('/api/dashboard/summary');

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

  const repairs = useMemo(() => openQueue(tickets ?? []), [tickets]);
  const urgent = repairs.filter((tk) => tk.priority === 'urgent').length;
  const roomsDown = useMemo(() => (rooms ?? [])
    .map((r) => ({ ...r, down: r.beds.filter((b) => b === 'maintenance').length }))
    .filter((r) => r.roomMaintenance || r.down > 0), [rooms]);

  // The money figures arrive with the rest, so the page is laid out once.
  if (!rooms || !registrations || (!summary.data && !summary.failed)) return <LoadingSkeleton rows={6} />;

  const bedTotal = total(beds.all);
  const occupancy = Math.round((beds.all.occupied / Math.max(1, bedTotal)) * 100);
  const openRegistrations = (state?: object) => navigate('/admin/registrations', { state });
  const openBilling = (state?: object) => navigate('/admin/billing', { state });
  const money = summary.data;

  return (
    <div className="dash">
      <Card className="dash-todo dash-todo--five">
        <TodoCell
          icon={<ClipboardList size={18} />} label={t('dashboard.todoPending')} value={queue.length} tone="warning"
          hint={queue.length === 0 ? t('dashboard.todoPendingNone')
            : oldestWait > 0 ? t('dashboard.todoOldest', { count: oldestWait }) : t('dashboard.todoToday')}
          onClick={() => openRegistrations()}
        />
        <TodoCell
          icon={<BedDouble size={18} />} label={t('dashboard.todoNeedsBed')} value={needsBed} tone="warning"
          hint={t('dashboard.todoNeedsBedHint')} onClick={() => openRegistrations({ tab: 'needsBed' })}
        />
        <TodoCell
          icon={<ArrowLeftRight size={18} />} label={t('dashboard.todoReview')} value={money?.review.count ?? null} tone="warning"
          hint={!money ? '' : money.review.count ? t('dashboard.todoReviewHint', { amount: formatMoney(money.review.amount) }) : t('dashboard.todoReviewNone')}
          onClick={() => openBilling({ tab: 'reconcile' })}
        />
        <TodoCell
          icon={<AlarmClock size={18} />} label={t('dashboard.todoOverdue')} value={money?.overdue.count ?? null} tone="danger"
          hint={!money ? '' : money.overdue.count
            ? t('dashboard.todoOverdueHint', { amount: formatMoney(money.overdue.amount) }) : t('dashboard.todoOverdueNone')}
          onClick={() => openBilling(money?.overdue.items[0] ? { month: money.overdue.items[0].month } : undefined)}
        />
        {tickets ? (
          <TodoCell
            icon={<Wrench size={18} />} label={t('dashboard.todoRepairs')} value={repairs.length} tone={urgent ? 'danger' : 'warning'}
            hint={urgent ? t('dashboard.todoRepairsHint', { count: urgent }) : t('dashboard.todoRepairsNone')}
            onClick={() => navigate('/admin/maintenance')}
          />
        ) : (
          <TodoCell
            icon={<Wrench size={18} />} label={t('dashboard.todoMaintenance')} value={beds.all.maintenance} tone="warning"
            hint={t('dashboard.todoClosedRooms', { count: beds.closedRooms })} onClick={() => navigate('/admin/rooms')}
          />
        )}
      </Card>

      <div className="dash-pair">
        <Card className="section-card">
          <div className="section-head">
            <h2 className="section-title">{t('dashboard.paymentsTitle')}</h2>
            <button type="button" className="text-link-btn" onClick={() => openBilling()}>{t('dashboard.paymentsOpen')}</button>
          </div>
          {!money ? (
            <div className="dash-empty">
              <p className="cell-sub">{t('dashboard.paymentsFailed')}</p>
              <Button size="sm" variant="outline" onClick={summary.reload}>{t('auth.retryBtn')}</Button>
            </div>
          ) : money.review.count + money.claimed.count + money.overdue.count === 0 ? (
            <p className="cell-sub dash-empty">{t('dashboard.paymentsClear')}</p>
          ) : (
            <>
              {money.review.count > 0 && (
                <ItemList title={t('dashboard.reviewList')} count={money.review.count}>
                  {money.review.items.map((tx) => (
                    <ItemRow
                      key={tx.id} tone="warning" title={tx.description} sub={formatDate(tx.receivedAt)}
                      side={formatMoney(tx.amount)} onClick={() => openBilling({ tab: 'reconcile' })}
                    />
                  ))}
                </ItemList>
              )}
              {money.claimed.count > 0 && (
                <ItemList title={t('dashboard.claimedList')} count={money.claimed.count}>
                  {money.claimed.items.map((inv) => (
                    <ItemRow
                      key={inv.id} tone="info" title={inv.studentName}
                      sub={`${inv.invoiceCode} · ${t('billing.claimed', { time: formatDateTime(inv.claimedAt) })}`}
                      side={formatMoney(inv.totalAmount)} onClick={() => openBilling({ month: inv.month, invoiceId: inv.id })}
                    />
                  ))}
                </ItemList>
              )}
              {money.overdue.count > 0 && (
                <ItemList title={t('dashboard.overdueList')} count={money.overdue.count}>
                  {money.overdue.items.map((inv) => (
                    <ItemRow
                      key={inv.id} tone="danger" title={inv.studentName}
                      sub={`${inv.invoiceCode} · ${t('dashboard.dueOn', { date: formatDate(inv.dueDate) })}`}
                      side={formatMoney(inv.totalAmount)} onClick={() => openBilling({ month: inv.month, invoiceId: inv.id })}
                    />
                  ))}
                </ItemList>
              )}
            </>
          )}
        </Card>

        <Card className="section-card">
          <div className="section-head">
            <h2 className="section-title">{t('dashboard.issuesTitle')}</h2>
            <button type="button" className="text-link-btn" onClick={() => navigate(tickets ? '/admin/maintenance' : '/admin/rooms')}>
              {t(tickets ? 'common.viewAll' : 'dashboard.viewRooms')}
            </button>
          </div>
          {repairs.length + roomsDown.length === 0 && <p className="cell-sub dash-empty">{t('dashboard.issuesClear')}</p>}
          {repairs.length > 0 && (
            <ItemList
              title={t('dashboard.repairList')} count={repairs.length}
              note={<Badge tone="neutral">{t('dashboard.demoTickets')}</Badge>}
            >
              {repairs.slice(0, 3).map((tk) => {
                const age = daysSinceVn(tk.createdAt);
                return (
                  <ItemRow
                    key={tk.id} tone={tk.priority === 'urgent' ? 'danger' : STATUS_TONE[tk.status] === 'info' ? 'info' : 'warning'}
                    title={localizeLabel(tk.equipment, lang)}
                    sub={`${t('maintenance.roomValue', { room: tk.roomCode })} · ${age > 0 ? t('dashboard.waitDays', { count: age }) : t('dashboard.waitToday')}`}
                    side={tk.priority === 'urgent'
                      ? <Badge tone="danger" variant="chip"><Flame size={12} />{t('maintenancePriority.urgent')}</Badge>
                      : <Badge tone={STATUS_TONE[tk.status]}>{t(`maintenanceStatus.${tk.status}`)}</Badge>}
                    onClick={() => navigate('/admin/maintenance')}
                  />
                );
              })}
            </ItemList>
          )}
          {roomsDown.length > 0 && (
            <ItemList title={t('dashboard.roomList')} count={roomsDown.length}>
              {roomsDown.slice(0, 3).map((r) => (
                <ItemRow
                  key={r.id} tone="warning" title={r.roomCode} sub={t('dorm.buildingLabel', { code: r.buildingCode })}
                  side={r.roomMaintenance ? t('dashboard.roomClosed') : t('dashboard.bedsDown', { count: r.down })}
                  onClick={() => navigate('/admin/rooms')}
                />
              ))}
            </ItemList>
          )}
        </Card>
      </div>

      {money && <CollectionChart months={money.months} />}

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

    </div>
  );
}

type Tone = 'warning' | 'danger' | 'info';

/** One number the office has to act on. The icon takes the status colour only while something is waiting. */
function TodoCell({ icon, label, value, hint, tone, onClick }: {
  icon: ReactNode; label: string; value: number | null; hint: string; tone: 'warning' | 'danger'; onClick: () => void;
}) {
  return (
    <button type="button" className={`dash-todo__cell${value ? ` is-${tone}` : ''}`} onClick={onClick}>
      <span className="dash-todo__icon" aria-hidden="true">{icon}</span>
      <span className="dash-todo__label">{label}</span>
      <span className="dash-todo__value">{value ?? '—'}</span>
      <span className="dash-todo__hint">{hint}</span>
      <ArrowRight className="dash-todo__go" size={16} aria-hidden="true" />
    </button>
  );
}

function ItemList({ title, count, note, children }: { title: string; count: number; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="dash-list">
      <h3 className="dash-list__title">{title} <b className="tabular-nums">{count}</b>{note}</h3>
      {children}
    </section>
  );
}

function ItemRow({ tone, title, sub, side, onClick }: {
  tone: Tone; title: string; sub: string; side: ReactNode; onClick: () => void;
}) {
  return (
    <button type="button" className="dash-row" onClick={onClick}>
      <span className={`status-dot status-dot--${tone}`} aria-hidden="true" />
      <span className="dash-row__text">
        <span className="cell-primary dash-row__title">{title}</span>
        <span className="cell-sub tabular-nums">{sub}</span>
      </span>
      <span className="dash-row__side tabular-nums">{side}</span>
    </button>
  );
}

/** Money billed in each of the last six periods, split by whether it has arrived. */
function CollectionChart({ months }: { months: DashboardSummaryDto['months'] }) {
  const { t, i18n } = useTranslation();
  const compact = useMemo(
    () => new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi', { notation: 'compact', maximumFractionDigits: 2 }),
    [i18n.language],
  );
  const billed = months.reduce((sum, m) => sum + m.collected + m.outstanding, 0);
  const collected = months.reduce((sum, m) => sum + m.collected, 0);
  // Rounded down, so 100% only shows once nothing is owed.
  const percent = Math.floor((collected / Math.max(1, billed)) * 100);

  return (
    <BarChartCard
      title={t('dashboard.collectionTitle')}
      // MM/YY, short enough for six columns on a phone.
      data={months.map((m) => ({ label: `${m.month.slice(5)}/${m.month.slice(2, 4)}`, primary: m.collected, secondary: m.outstanding }))}
      primarySeriesLabel={t('dashboard.seriesCollected')}
      secondarySeriesLabel={t('dashboard.seriesOutstanding')}
      totalLabel={t('dashboard.seriesTotal')}
      formatValue={formatMoney}
      formatTick={(value) => compact.format(value)}
      emptyText={t('dashboard.collectionEmpty')}
      summary={billed > 0 && (
        <div className="dash-collect">
          <span className="cell-sub tabular-nums">{t('dashboard.collectedShare', { percent, total: formatMoney(billed) })}</span>
          <div className="dash-bar" aria-hidden="true">
            <span className="dash-bar__seg dash-bar__seg--collected" style={{ flexGrow: percent / 100 }} />
          </div>
        </div>
      )}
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
