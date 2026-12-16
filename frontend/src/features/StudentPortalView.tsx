import { useMemo, useState } from 'react';
import {
  BedDouble,
  ClipboardList,
  Plus,
  Send,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../context/authHelpers';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Select,
  StatCard,
  type BadgeTone,
} from '../components/ui';
import { localizeLabel } from '../i18n/localizeData';
import type {
  DormInvoice,
  DormRegistration,
  MaintenanceTicket,
  RegistrationStatus,
  Resident,
} from '../types/student';
import './features.css';

export interface StudentPortalViewProps {
  residents: Resident[];
  registrations: DormRegistration[];
  invoices: DormInvoice[];
  tickets: MaintenanceTicket[];
  onSubmitRegistration: (reg: {
    studentCode: string;
    studentName: string;
    preferredBuilding: string;
    roomType: string;
  }) => void;
}

const regToneMap: Record<RegistrationStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function StudentPortalView({
  residents,
  registrations,
  invoices,
  tickets,
  onSubmitRegistration,
}: StudentPortalViewProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const { user } = useAuth();
  const navigate = useNavigate();

  const [applyOpen, setApplyOpen] = useState(false);
  const [preferredBuilding, setPreferredBuilding] = useState('Tòa A');
  const [roomType, setRoomType] = useState('Phòng 4 giường • Tiêu chuẩn');

  // Match strictly to the currently logged-in student
  const myResident = useMemo(() => {
    if (!user) return undefined;
    return residents.find(
      (r) =>
        r.stayStatus === 'staying' &&
        ((user.studentCode &&
          r.studentCode.toUpperCase() === user.studentCode.toUpperCase()) ||
          r.name.toLowerCase() === user.fullName.toLowerCase()),
    );
  }, [residents, user]);

  const myRegistrations = useMemo(() => {
    if (!user) return [];
    return registrations.filter(
      (reg) =>
        (user.studentCode &&
          reg.studentCode.toUpperCase() === user.studentCode.toUpperCase()) ||
        reg.studentName.toLowerCase() === user.fullName.toLowerCase(),
    );
  }, [registrations, user]);

  const myInvoices = useMemo(() => {
    if (!user) return [];
    return invoices.filter(
      (inv) =>
        inv.studentName.toLowerCase() === user.fullName.toLowerCase() ||
        (myResident && inv.roomCode === myResident.roomCode),
    );
  }, [invoices, user, myResident]);

  const myTickets = useMemo(() => {
    if (!user) return [];
    return tickets.filter(
      (tk) =>
        tk.reportedBy.toLowerCase() === user.fullName.toLowerCase() ||
        (myResident && tk.roomCode === myResident.roomCode),
    );
  }, [tickets, user, myResident]);

  const latestReg = myRegistrations[0];
  const hasPendingReg = latestReg?.status === 'pending';
  const unpaidInvoices = myInvoices.filter((inv) => inv.status !== 'paid');
  const totalDebt = unpaidInvoices.reduce(
    (sum, inv) => sum + Math.max(0, inv.totalAmount - inv.paidAmount),
    0,
  );

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    onSubmitRegistration({
      studentCode: user.studentCode ?? 'SV-NEW',
      studentName: user.fullName,
      preferredBuilding,
      roomType,
    });
    toast.success(t('studentPortal.toastRegSubmitted'));
    setApplyOpen(false);
  };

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

          {myResident ? (
            <Badge tone="success">
              <span className="status-dot status-dot--success" />
              {t('stayStatus.staying')}
            </Badge>
          ) : (
            <Badge tone={latestReg ? regToneMap[latestReg.status] : 'neutral'}>
              <span
                className={`status-dot status-dot--${latestReg ? regToneMap[latestReg.status] : 'neutral'}`}
              />
              {latestReg
                ? t(`registrationStatus.${latestReg.status}`)
                : t('studentPortal.noRoomYet')}
            </Badge>
          )}
        </div>
      </Card>

      <div className="kpi-grid">
        <StatCard
          label={t('studentPortal.currentRoom')}
          value={
            myResident
              ? `${myResident.roomCode} • ${myResident.bedCode}`
              : t('studentPortal.noRoomShort')
          }
          icon={<BedDouble size={20} />}
          iconTone="blue"
        />
        <StatCard
          label={t('studentPortal.latestReg')}
          value={
            latestReg
              ? t(`registrationStatus.${latestReg.status}`)
              : t('studentPortal.notSubmitted')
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

      {/* When student does NOT have a room yet, display registration status / apply CTA */}
      {!myResident && (
        <Card className="section-card">
          <div className="section-head">
            <h3 className="section-title">{t('studentPortal.regStatusCardTitle')}</h3>
            {!hasPendingReg && (
              <Button icon={<Plus size={15} />} onClick={() => setApplyOpen(true)}>
                {latestReg?.status === 'rejected'
                  ? t('studentPortal.reapplyBtn')
                  : t('studentPortal.applyDormBtn')}
              </Button>
            )}
          </div>

          {latestReg ? (
            <div className="drawer-info-card">
              <div className="drawer-info-row">
                <span className="cell-sub">{t('registrations.colPreference')}</span>
                <span className="cell-primary">
                  {localizeLabel(latestReg.preferredBuilding, lang)} •{' '}
                  {localizeLabel(latestReg.roomType, lang)}
                </span>
              </div>
              <div className="drawer-info-row">
                <span className="cell-sub">{t('registrations.colDate')}</span>
                <span className="cell-primary tabular-nums">{latestReg.submittedAt}</span>
              </div>
              <div className="drawer-info-row">
                <span className="cell-sub">{t('registrations.colStatus')}</span>
                <Badge tone={regToneMap[latestReg.status]}>
                  <span
                    className={`status-dot status-dot--${regToneMap[latestReg.status]}`}
                  />
                  {t(`registrationStatus.${latestReg.status}`)}
                </Badge>
              </div>
              {latestReg.rejectReason && (
                <div className="reg-reject-box">
                  <span className="ui-field__label">
                    {t('registrations.rejectReasonLabel')}
                  </span>
                  <span className="cell-primary">{latestReg.rejectReason}</span>
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              title={t('studentPortal.noRoomBannerTitle')}
              description={t('studentPortal.noRoomBannerDesc')}
              action={
                <Button icon={<Send size={14} />} onClick={() => setApplyOpen(true)}>
                  {t('studentPortal.applyDormBtn')}
                </Button>
              }
            />
          )}
        </Card>
      )}

      {/* Active Resident Invoices & Maintenance Tickets */}
      {myResident && (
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
            {unpaidInvoices.length === 0 ? (
              <span className="cell-sub">{t('studentPortal.noDebtMsg')}</span>
            ) : (
              <div className="divided-list">
                {unpaidInvoices.map((inv) => (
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
            )}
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
            {myTickets.length === 0 ? (
              <span className="cell-sub">{t('common.empty')}</span>
            ) : (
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
            )}
          </Card>
        </div>
      )}

      {/* Modal: Submit Dormitory Registration Application */}
      <Modal
        open={applyOpen}
        title={t('studentPortal.applyModalTitle')}
        onClose={() => setApplyOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setApplyOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="student-apply-form" icon={<Send size={14} />}>
              {t('studentPortal.submitRegBtn')}
            </Button>
          </>
        }
      >
        <form id="student-apply-form" className="form-grid" onSubmit={handleApplySubmit}>
          <Select
            id="apply-building"
            label={t('rooms.fieldBuilding')}
            value={preferredBuilding}
            onChange={(e) => setPreferredBuilding(e.target.value)}
            options={[
              { value: 'Tòa A', label: localizeLabel('Tòa A', lang) },
              { value: 'Tòa B', label: localizeLabel('Tòa B', lang) },
            ]}
          />
          <Select
            id="apply-roomtype"
            label={t('rooms.fieldRoomType')}
            value={roomType}
            onChange={(e) => setRoomType(e.target.value)}
            options={[
              {
                value: 'Phòng 4 giường • Tiêu chuẩn',
                label: localizeLabel('Phòng 4 giường • Tiêu chuẩn', lang),
              },
              {
                value: 'Phòng 4 giường • Máy lạnh',
                label: localizeLabel('Phòng 4 giường • Máy lạnh', lang),
              },
              {
                value: 'Phòng 2 giường • Dịch vụ',
                label: localizeLabel('Phòng 2 giường • Dịch vụ', lang),
              },
            ]}
          />
        </form>
      </Modal>
    </>
  );
}
