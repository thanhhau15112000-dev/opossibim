import { BookOpen, Clock, Users, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BarChartCard } from '../components/charts/BarChartCard';
import { DonutChartCard } from '../components/charts/DonutChartCard';
import { Avatar, Badge, Card, StatCard } from '../components/ui';
import { recentRequests, tuitionChartByPeriod } from '../data/mockData';
import type { NavSection, Student } from '../types/student';
import './features.css';

export interface DashboardViewProps {
  students: Student[];
  onNavigate: (section: NavSection) => void;
}

/**
 * Overview dashboard screen matching the reference 3-row composition.
 */
export function DashboardView({ students, onNavigate }: DashboardViewProps) {
  const { t } = useTranslation();

  const activeCount = students.filter((s) => s.status === 'active').length;
  const pausedCount = students.filter((s) => s.status === 'paused').length;
  const inactiveCount = students.filter((s) => s.status === 'inactive').length;
  const activePct = Math.round((activeCount / Math.max(1, students.length)) * 100);

  return (
    <>
      <div className="kpi-grid">
        <StatCard
          label={t('dashboard.totalStudents')}
          value={students.length.toLocaleString('vi-VN')}
          icon={<Users size={20} />}
          iconTone="blue"
          trend={{ text: '+12%', direction: 'up' }}
        />
        <StatCard
          label={t('dashboard.classes')}
          value="42"
          icon={<BookOpen size={20} />}
          iconTone="indigo"
          trend={{ text: '+2', direction: 'up' }}
        />
        <StatCard
          label={t('dashboard.tuitionMonthly')}
          value="450M"
          icon={<Wallet size={20} />}
          iconTone="green"
          trend={{ text: '-4%', direction: 'down' }}
        />
        <StatCard
          label={t('dashboard.pendingRequests')}
          value={recentRequests.filter((r) => r.status === 'pending').length}
          icon={<Clock size={20} />}
          iconTone="amber"
          trend={{ text: '-2', direction: 'up' }}
        />
      </div>

      <div className="charts-grid">
        <BarChartCard
          title={t('dashboard.tuitionChartTitle')}
          dataByPeriod={tuitionChartByPeriod}
          periodOptions={[
            { value: '6m', label: t('dashboard.period6m') },
            { value: '12m', label: t('dashboard.period12m') },
          ]}
          periodAriaLabel={t('dashboard.periodAria')}
          unitLabel={t('common.studentsUnit')}
        />

        <DonutChartCard
          title={t('dashboard.studentStatusTitle')}
          centerValue={`${activePct}%`}
          centerLabel={t('dashboard.activeRateLabel')}
          segments={[
            { label: t('status.active'), value: activeCount, color: 'var(--color-brand-primary)' },
            { label: t('status.paused'), value: pausedCount, color: '#f59e0b' },
            { label: t('status.inactive'), value: inactiveCount, color: 'var(--color-donut-inactive)' },
          ]}
        />
      </div>

      <Card className="section-card">
        <div className="section-head">
          <h2 className="section-title">{t('dashboard.recentRequests')}</h2>
          <button
            type="button"
            className="text-link-btn"
            onClick={() => onNavigate('notices')}
          >
            {t('common.viewAll')}
          </button>
        </div>

        <div className="divided-list">
          {recentRequests.map((req) => (
            <div key={req.id} className="divided-list__item">
              <div className="stack-row">
                <Avatar name={req.studentName} />
                <div className="stack-col">
                  <span className="cell-primary">{req.studentName}</span>
                  <span className="cell-sub">{req.meta}</span>
                </div>
              </div>
              <Badge tone={req.status === 'approved' ? 'success' : 'warning'}>
                {t(`requestStatus.${req.status}`)}
              </Badge>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
