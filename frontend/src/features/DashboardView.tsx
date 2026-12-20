import { useMemo } from 'react';
import { toast } from 'sonner';
import { BedDouble, Building2, Check, ClipboardList, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BarChartCard } from '../components/charts/BarChartCard';
import { DonutChartCard } from '../components/charts/DonutChartCard';
import { Avatar, Badge, Button, Card, StatCard, type BadgeTone } from '../components/ui';
import { revenueChartByPeriod } from '../data/mockData';
import { localizeLabel } from '../i18n/localizeData';
import { apiErrorMessage, useApiData } from '../hooks/useApiData';
import { apiClient } from '../lib/api';
import type {
  DormInvoice,
  DormRoom,
  MaintenanceTicket,
  NavSection,
  RegistrationDto,
  RegistrationState,
} from '../types/dorm';
import './features.css';

export interface DashboardViewProps {
  rooms: DormRoom[];
  invoices: DormInvoice[];
  tickets: MaintenanceTicket[];
  onNavigate?: (section: NavSection) => void;
}

const emptyChart: typeof revenueChartByPeriod = {};

const regToneMap: Record<RegistrationState, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
};

export function DashboardView({
  rooms,
  invoices,
  tickets,
  onNavigate,
}: DashboardViewProps) {
  const { t, i18n } = useTranslation();
  const { data: regData, reload: reloadRegistrations } = useApiData<RegistrationDto[]>('/api/registrations');
  const registrations = regData ?? [];
  const pendingRegistrations = registrations.filter((r) => r.status === 'PENDING');
  const quickApprove = async (reg: RegistrationDto) => {
    try {
      await apiClient.patch(`/api/registrations/${reg.id}/approve`, {});
      toast.success(t('dorm.reg.toastApproved', { name: reg.studentName }));
    } catch (error) {
      toast.error(apiErrorMessage(t, error));
    }
    reloadRegistrations();
  };
  const lang = i18n.language === 'en' ? 'en' : 'vi';

  const localizedChartData = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(import.meta.env.MODE === 'staging' ? revenueChartByPeriod : emptyChart).map(([key, rows]) => [
          key,
          rows.map((row) => ({ ...row, label: localizeLabel(row.label, lang) })),
        ]),
      ),
    [lang],
  );

  // Synchronized bed metrics shared across StatCard and DonutChartCard
  const totalBeds = rooms.reduce((sum, r) => sum + r.capacity, 0);
  const maintenanceBeds = rooms
    .filter((r) => r.status === 'maintenance')
    .reduce((sum, r) => sum + r.capacity, 0);
  const occupiedBeds = rooms
    .filter((r) => r.status !== 'maintenance')
    .reduce((sum, r) => sum + r.occupied, 0);
  const availableBeds = Math.max(0, totalBeds - occupiedBeds - maintenanceBeds);
  const occupancyPct = Math.round((occupiedBeds / Math.max(1, totalBeds)) * 100);

  const activeRoomsCount = rooms.filter((r) => r.status !== 'maintenance').length;
  const collectedTotal = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  const pendingRegCount = pendingRegistrations.length;
  const openTicketsCount = tickets.filter((tk) => tk.status !== 'completed').length;

  return (
    <>
      <div className="kpi-grid">
        <StatCard
          label={t('dashboard.availableBeds')}
          value={`${availableBeds} / ${totalBeds}`}
          icon={<BedDouble size={20} />}
          iconTone="blue"
          trend={{ text: `${occupancyPct}% ${t('dashboard.occupancyRateLabel')}`, direction: 'up' }}
        />
        <StatCard
          label={t('dashboard.activeRooms')}
          value={`${activeRoomsCount} / ${rooms.length}`}
          icon={<Building2 size={20} />}
          iconTone="indigo"
          trend={{
            text: `${rooms.length - activeRoomsCount} ${t('rooms.maintenanceShort')}`,
            direction: rooms.length - activeRoomsCount > 0 ? 'down' : 'up',
          }}
        />
        {import.meta.env.MODE === 'staging' && <>
        <StatCard
          label={t('dashboard.monthlyRevenue')}
          value={`${(collectedTotal / 1_000_000).toFixed(2)}M`}
          icon={<Wallet size={20} />}
          iconTone="green"
        />
        <StatCard
          label={t('dashboard.pendingItems')}
          value={pendingRegCount + openTicketsCount}
          icon={<ClipboardList size={20} />}
          iconTone="amber"
          trend={{ text: `${pendingRegCount} ${t('dashboard.pendingRegUnit')}`, direction: 'up' }}
        />
        </>}
      </div>

      <div className="charts-grid">
        {import.meta.env.MODE === 'staging' && <BarChartCard
          title={t('dashboard.revenueChartTitle')}
          dataByPeriod={localizedChartData}
          periodOptions={[
            { value: '6m', label: t('dashboard.period6m') },
            { value: '12m', label: t('dashboard.period12m') },
          ]}
          periodAriaLabel={t('dashboard.periodAria')}
          unitLabel={t('common.millionUnit')}
          primarySeriesLabel={t('dashboard.seriesRoomFee')}
          secondarySeriesLabel={t('dashboard.seriesUtilityFee')}
          totalLabel={t('dashboard.seriesTotal')}
        />}

        <DonutChartCard
          title={t('dashboard.bedStatusTitle')}
          centerValue={`${occupancyPct}%`}
          centerLabel={t('dashboard.bedSummaryCenter', {
            occupied: occupiedBeds,
            total: totalBeds,
          })}
          segments={[
            {
              label: t('dashboard.occupiedBeds'),
              value: occupiedBeds,
              color: 'var(--color-brand-primary)',
            },
            {
              label: t('rooms.available'),
              value: availableBeds,
              color: 'var(--color-status-success-text)',
            },
            {
              label: t('rooms.maintenance'),
              value: maintenanceBeds,
              color: 'var(--color-status-warning-text)',
            },
          ]}
        />
      </div>

      <Card className="section-card">
        <div className="section-head">
          <h2 className="section-title">{t('dashboard.recentRegistrations')}</h2>
          {onNavigate && <button
            type="button"
            className="text-link-btn"
            onClick={() => onNavigate('registrations')}
          >
            {t('common.viewAll')}
          </button>}
        </div>

        <div className="divided-list">
          {pendingRegistrations.length === 0 && <span className="cell-sub">{t('dorm.reg.empty')}</span>}
          {pendingRegistrations.slice(0, 4).map((reg) => (
            <div key={reg.id} className="divided-list__item">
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
              <div className="stack-row">
                {reg.status === 'PENDING' && (
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<Check size={14} />}
                    onClick={() => void quickApprove(reg)}
                  >
                    {t('dashboard.quickApprove')}
                  </Button>
                )}
                <Badge tone={regToneMap[reg.status]}>
                  {t(`registrationStatus.${reg.status.toLowerCase()}`)}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
