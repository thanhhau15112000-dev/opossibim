import { BedDouble, ClipboardList, Wallet, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authHelpers';
import { Badge, Button, Card, StatCard } from '../components/ui';
import type { DormInvoice, DormRegistration, MaintenanceTicket } from '../types/student';
import './features.css';

export interface StudentPortalViewProps {
  registrations: DormRegistration[];
  invoices: DormInvoice[];
  tickets: MaintenanceTicket[];
}

export function StudentPortalView({
  registrations,
  invoices,
  tickets,
}: StudentPortalViewProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const latestReg = registrations[0];
  const unpaidInvoices = invoices.filter((inv) => inv.status !== 'paid');
  const totalDebt = unpaidInvoices.reduce(
    (sum, inv) => sum + Math.max(0, inv.totalAmount - inv.paidAmount),
    0,
  );
  const myTickets = tickets.slice(0, 3);

  return (
    <>
      <Card className="section-card">
        <div className="section-head section-head--flush">
          <div className="stack-col">
            <h2 className="section-title">
              {t('studentPortal.greeting', { name: user?.fullName ?? 'Sinh viên' })}
            </h2>
            <span className="cell-sub tabular-nums">
              {user?.studentCode ? `${user.studentCode} • ` : ''}
              {user?.email}
            </span>
          </div>
          <Badge tone="success">
            <span className="status-dot status-dot--success" />
            {t('stayStatus.staying')}
          </Badge>
        </div>
      </Card>

      <div className="kpi-grid">
        <StatCard
          label={t('studentPortal.currentRoom')}
          value="A-101 • G-01"
          icon={<BedDouble size={20} />}
          iconTone="blue"
        />
        <StatCard
          label={t('studentPortal.latestReg')}
          value={
            latestReg
              ? t(`registrationStatus.${latestReg.status}`)
              : t('common.empty')
          }
          icon={<ClipboardList size={20} />}
          iconTone="indigo"
        />
        <StatCard
          label={t('studentPortal.outstandingDebt')}
          value={`${totalDebt.toLocaleString('vi-VN')}đ`}
          icon={<Wallet size={20} />}
          iconTone="amber"
        />
        <StatCard
          label={t('studentPortal.openIssues')}
          value={myTickets.filter((tk) => tk.status !== 'completed').length}
          icon={<Wrench size={20} />}
          iconTone="green"
        />
      </div>

      <div className="settings-layout">
        <Card className="section-card">
          <div className="section-head">
            <h3 className="section-title">{t('studentPortal.unpaidInvoicesTitle')}</h3>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/student/notices')}
            >
              {t('nav.notices')}
            </Button>
          </div>
          <div className="divided-list">
            {unpaidInvoices.slice(0, 3).map((inv) => (
              <div key={inv.id} className="divided-list__item">
                <div className="stack-col">
                  <span className="cell-primary tabular-nums">{inv.invoiceCode}</span>
                  <span className="cell-sub">
                    {t('billing.periodPrefix')} {inv.period} • {inv.dueDate}
                  </span>
                </div>
                <span className="deficit-text tabular-nums">
                  {(inv.totalAmount - inv.paidAmount).toLocaleString('vi-VN')}đ
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="section-card">
          <div className="section-head">
            <h3 className="section-title">{t('studentPortal.recentTicketsTitle')}</h3>
            <Button
              size="sm"
              icon={<Wrench size={14} />}
              onClick={() => navigate('/student/maintenance')}
            >
              {t('maintenance.createTicket')}
            </Button>
          </div>
          <div className="divided-list">
            {myTickets.map((tk) => (
              <div key={tk.id} className="divided-list__item">
                <div className="stack-col">
                  <span className="cell-primary">{tk.equipment}</span>
                  <span className="cell-sub tabular-nums">
                    {tk.ticketCode} • {tk.createdAt}
                  </span>
                </div>
                <Badge tone={tk.status === 'completed' ? 'success' : 'warning'}>
                  {t(`maintenanceStatus.${tk.status}`)}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
