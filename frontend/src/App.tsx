import { useState } from 'react';
import {
  BedDouble,
  Bell,
  ClipboardList,
  LayoutGrid,
  Settings,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from './components/layout/AppShell';
import type { NavItem } from './components/layout/Sidebar';
import {
  initialInvoices,
  initialMaintenance,
  initialNotices,
  initialRegistrations,
  initialResidents,
  initialRooms,
} from './data/mockData';
import { AttendanceView } from './features/AttendanceView';
import { ClassesView } from './features/ClassesView';
import { DashboardView } from './features/DashboardView';
import { NoticesView } from './features/NoticesView';
import { RegistrationsView } from './features/RegistrationsView';
import { SettingsView } from './features/SettingsView';
import { StudentsView } from './features/StudentsView';
import { TuitionView } from './features/TuitionView';
import { useTheme } from './hooks/useTheme';
import type {
  DormInvoice,
  DormRegistration,
  DormRoom,
  MaintenanceTicket,
  NavSection,
  NoticeItem,
  Resident,
} from './types/student';

export function App() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [searchValue, setSearchValue] = useState('');
  const [residents, setResidents] = useState<Resident[]>(initialResidents);
  const [rooms, setRooms] = useState<DormRoom[]>(initialRooms);
  const [registrations, setRegistrations] =
    useState<DormRegistration[]>(initialRegistrations);
  const [invoices, setInvoices] = useState<DormInvoice[]>(initialInvoices);
  const [tickets, setTickets] = useState<MaintenanceTicket[]>(initialMaintenance);
  const [notices, setNotices] = useState<NoticeItem[]>(initialNotices);

  const unreadNoticeCount = notices.filter((n) => !n.read).length;
  const pendingRegCount = registrations.filter((r) => r.status === 'pending').length;

  const pushSystemNotice = (title: string, body: string, tag: string) => {
    setNotices((prev) => [
      {
        id: String(Date.now()),
        title,
        date: '12/12/2026',
        body,
        tags: [tag],
        read: false,
      },
      ...prev,
    ]);
  };

  const navItems: NavItem<NavSection>[] = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: <LayoutGrid size={18} /> },
    { id: 'residents', label: t('nav.residents'), icon: <Users size={18} /> },
    { id: 'rooms', label: t('nav.rooms'), icon: <BedDouble size={18} /> },
    {
      id: 'registrations',
      label: t('nav.registrations'),
      icon: <ClipboardList size={18} />,
      badgeCount: pendingRegCount,
    },
    { id: 'billing', label: t('nav.billing'), icon: <Wallet size={18} /> },
    { id: 'maintenance', label: t('nav.maintenance'), icon: <Wrench size={18} /> },
    {
      id: 'notices',
      label: t('nav.notices'),
      icon: <Bell size={18} />,
      badgeCount: unreadNoticeCount,
    },
    { id: 'settings', label: t('nav.settings'), icon: <Settings size={18} /> },
  ];

  const pageTitleMap: Record<NavSection, string> = {
    dashboard: t('nav.dashboard'),
    residents: t('nav.residents'),
    rooms: t('nav.rooms'),
    registrations: t('nav.registrations'),
    billing: t('nav.billing'),
    maintenance: t('nav.maintenance'),
    notices: t('nav.notices'),
    settings: t('nav.settings'),
  };

  const handleAddResident = (newResident: Omit<Resident, 'id'>) => {
    setResidents((prev) => [{ ...newResident, id: String(Date.now()) }, ...prev]);
  };

  const handleAddRoom = (newRoom: Omit<DormRoom, 'id'>) => {
    setRooms((prev) => [{ ...newRoom, id: String(Date.now()) }, ...prev]);
  };

  const handleApproveRegistration = (id: string) => {
    const target = registrations.find((r) => r.id === id);
    setRegistrations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: 'approved' } : r)),
    );
    if (target) {
      pushSystemNotice(
        `Đã duyệt đơn nội trú — ${target.studentName}`,
        `Đơn đăng ký ${target.preferredBuilding} (${target.roomType}) của ${target.studentCode} đã được phê duyệt.`,
        'Đăng ký nội trú',
      );
    }
  };

  const handleRejectRegistration = (id: string, reason: string) => {
    const target = registrations.find((r) => r.id === id);
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'rejected', rejectReason: reason } : r,
      ),
    );
    if (target) {
      pushSystemNotice(
        `Từ chối đơn nội trú — ${target.studentName}`,
        `Lý do từ chối: ${reason}`,
        'Đăng ký nội trú',
      );
    }
  };

  const handleCreateInvoice = (invoice: Omit<DormInvoice, 'id'>) => {
    setInvoices((prev) => [{ ...invoice, id: String(Date.now()) }, ...prev]);
    pushSystemNotice(
      `Phát hành hóa đơn ${invoice.invoiceCode}`,
      `Hóa đơn phòng ${invoice.roomCode} (${invoice.studentName}) kỳ ${invoice.period}: ${invoice.totalAmount.toLocaleString('vi-VN')}đ.`,
      'Khoản thu',
    );
  };

  const handleMarkInvoicePaid = (id: string) => {
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === id
          ? { ...inv, paidAmount: inv.totalAmount, status: 'paid' }
          : inv,
      ),
    );
  };

  const handleCreateTicket = (
    ticket: Omit<MaintenanceTicket, 'id' | 'ticketCode' | 'createdAt' | 'status'>,
  ) => {
    const nextCode = `BT-2026-${String(tickets.length + 1).padStart(3, '0')}`;
    setTickets((prev) => [
      {
        ...ticket,
        id: String(Date.now()),
        ticketCode: nextCode,
        createdAt: '12/12/2026',
        status: 'new',
      },
      ...prev,
    ]);
  };

  const handleAdvanceTicket = (id: string) => {
    const target = tickets.find((tk) => tk.id === id);
    if (!target) return;

    setTickets((prev) =>
      prev.map((tk) => {
        if (tk.id !== id) return tk;
        if (tk.status === 'new') {
          return { ...tk, status: 'assigned', technician: 'Lê Văn Hùng (KTV)' };
        }
        if (tk.status === 'assigned') {
          return { ...tk, status: 'in_progress' };
        }
        return {
          ...tk,
          status: 'completed',
          resolutionNote: 'Đã kiểm tra và hoàn tất sửa chữa thiết bị.',
        };
      }),
    );

    if (target.status === 'in_progress') {
      pushSystemNotice(
        `Hoàn tất bảo trì ${target.ticketCode} (Phòng ${target.roomCode})`,
        `Thiết bị "${target.equipment}" đã được kỹ thuật viên xử lý xong.`,
        'Bảo trì',
      );
    }
  };

  const handleToggleNoticeRead = (id: string) => {
    setNotices((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n)),
    );
  };

  const handleMarkAllNoticesRead = () => {
    setNotices((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleAddNotice = (title: string, body: string, defaultTag: string) => {
    pushSystemNotice(title, body, defaultTag);
  };

  return (
    <AppShell
      brandName={t('common.brand')}
      navItems={navItems}
      activeNav={activeNav}
      onSelectNav={setActiveNav}
      pageTitle={pageTitleMap[activeNav]}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      theme={theme}
      onToggleTheme={toggleTheme}
      user={{ name: t('common.adminName'), role: t('common.adminRole') }}
    >
      {activeNav === 'dashboard' && (
        <DashboardView
          rooms={rooms}
          registrations={registrations}
          invoices={invoices}
          tickets={tickets}
          onNavigate={setActiveNav}
        />
      )}
      {activeNav === 'residents' && (
        <StudentsView
          residents={residents}
          globalSearch={searchValue}
          onAddResident={handleAddResident}
        />
      )}
      {activeNav === 'rooms' && (
        <ClassesView rooms={rooms} onAddRoom={handleAddRoom} />
      )}
      {activeNav === 'registrations' && (
        <RegistrationsView
          registrations={registrations}
          onApprove={handleApproveRegistration}
          onReject={handleRejectRegistration}
        />
      )}
      {activeNav === 'billing' && (
        <TuitionView
          invoices={invoices}
          onCreateInvoice={handleCreateInvoice}
          onMarkPaid={handleMarkInvoicePaid}
        />
      )}
      {activeNav === 'maintenance' && (
        <AttendanceView
          tickets={tickets}
          onCreateTicket={handleCreateTicket}
          onAdvanceTicket={handleAdvanceTicket}
        />
      )}
      {activeNav === 'notices' && (
        <NoticesView
          notices={notices}
          onToggleRead={handleToggleNoticeRead}
          onMarkAllRead={handleMarkAllNoticesRead}
          onAddNotice={handleAddNotice}
        />
      )}
      {activeNav === 'settings' && <SettingsView />}
    </AppShell>
  );
}

export default App;
