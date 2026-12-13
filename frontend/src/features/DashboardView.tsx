import { BedDouble, Building2, ClipboardList, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BarChartCard } from '../components/charts/BarChartCard';
import { DonutChartCard } from '../components/charts/DonutChartCard';
import { Avatar, Badge, Card, StatCard, type BadgeTone } from '../components/ui';
import { revenueChartByPeriod } from '../data/mockData';
import type {
  DormInvoice,
  DormRegistration,
  DormRoom,
  MaintenanceTicket,
  NavSection,
  RegistrationStatus,
} from '../types/student';
import './features.css';

export interface DashboardViewProps {
  rooms: DormRoom[];
  registrations: DormRegistration[];
  invoices: DormInvoice[];
  tickets: MaintenanceTicket[];
  onNavigate: (section: NavSection) => void;
}

const regToneMap: Record<RegistrationStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function DashboardView({
  rooms,
  registrations,
  invoices,
  tickets,
  onNavigate,
}: DashboardViewProps) {
  const { t } = useTranslation();

  const totalBeds = rooms.reduce((sum, r) => sum + r.capacity, 0);
  const occupiedBeds = rooms.reduce((sum, r) => sum + r.occupied, 0);
  const maintenanceBeds = rooms
    .filter((r) => r.status === 'maintenance')
    .reduce((sum, r) => sum + r.capacity, 0);
  const availableBeds = Math.max(0, totalBeds - occupiedBeds - maintenanceBeds);
  const occupancyPct = Math.round((occupiedBeds / Math.max(1, totalBeds)) * 100);

  const activeRoomsCount = rooms.filter((r) => r.status !== 'maintenance').length;
  const collectedTotal = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  const pendingRegCount = registrations.filter((r) => r.status === 'pending').length;
  const openTicketsCount = tickets.filter((tk) => tk.status !== 'completed').length;

  return (
    <>
      <div className="kpi-grid">
        <StatCard
          label={t('dashboard.availableBeds')}
          value={`${availableBeds} / ${totalBeds}`}
          icon={<BedDouble size={20} />}
          iconTone="blue"
          trend={{ text: `${occupancyPct}%`, direction: 'up' }}
        />
        <StatCard
          label={t('dashboard.activeRooms')}
          value={`${activeRoomsCount} / ${rooms.length}`}
          icon={<Building2 size={20} />}
          iconTone="indigo"
          trend={{ text: `-${rooms.length - activeRoomsCount}`, direction: 'down' }}
        />
        <StatCard
          label={t('dashboard.monthlyRevenue')}
          value={`${(collectedTotal / 1_000_000).toFixed(2)}M`}
          icon={<Wallet size={20} />}
          iconTone="green"
          trend={{ text: '+8%', direction: 'up' }}
        />
        <StatCard
          label={t('dashboard.pendingItems')}
          value={pendingRegCount + openTicketsCount}
          icon={<ClipboardList size={20} />}
          iconTone="amber"
          trend={{ text: `${pendingRegCount} đơn`, direction: 'up' }}
        />
      </div>

      <div className="charts-grid">
        <BarChartCard
          title={t('dashboard.revenueChartTitle')}
          dataByPeriod={revenueChartByPeriod}
          periodOptions={[
            { value: '6m', label: t('dashboard.period6m') },
            { value: '12m', label: t('dashboard.period12m') },
          ]}
          periodAriaLabel={t('dashboard.periodAria')}
          unitLabel={t('common.millionUnit')}
        />

        <DonutChartCard
          title={t('dashboard.bedStatusTitle')}
          centerValue={`${occupancyPct}%`}
          centerLabel={t('dashboard.occupancyRateLabel')}
          segments={[
            {
              label: t('rooms.full'),
              value: occupiedBeds,
              color: 'var(--color-brand-primary)',
            },
            {
              label: t('rooms.available'),
              value: availableBeds,
              color: '#16a34a',
            },
            {
              label: t('rooms.maintenance'),
              value: maintenanceBeds,
              color: '#f59e0b',
            },
          ]}
        />
      </div>

      <Card className="section-card">
        <div className="section-head">
          <h2 className="section-title">{t('dashboard.recentRegistrations')}</h2>
          <button
            type="button"
            className="text-link-btn"
            onClick={() => onNavigate('registrations')}
          >
            {t('common.viewAll')}
          </button>
        </div>

        <div className="divided-list">
          {registrations.slice(0, 4).map((reg) => (
            <div key={reg.id} className="divided-list__item">
              <div className="stack-row">
                <Avatar name={reg.studentName} />
                <div className="stack-col">
                  <span className="cell-primary">{reg.studentName}</span>
                  <span className="cell-sub">
                    {reg.studentCode} • {reg.preferredBuilding} • {reg.roomType}
                  </span>
                </div>
              </div>
              <Badge tone={regToneMap[reg.status]}>
                {t(`registrationStatus.${reg.status}`)}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
