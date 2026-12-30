import { useMemo, useState, type ReactElement } from 'react';
import {
  BedDouble,
  Bell,
  ClipboardList,
  Home,
  LayoutGrid,
  Settings,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { USER_ROLES, type UserRole } from '@opossibim/shared';
import { Toaster } from 'sonner';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import type { NavItem } from './components/layout/Sidebar';
import { ConnectionErrorBanner } from './components/ui';
import { AuthProvider } from './context/AuthContext';
import { getDefaultRouteForRole, useAuth } from './context/authHelpers';
import { initialResidents } from './data/mockData';
import { MaintenanceView } from './features/MaintenanceView';
import { RoomsView } from './features/RoomsView';
import { DashboardView } from './features/DashboardView';
import { LoginPage } from './features/LoginPage';
import { NoticesView } from './features/NoticesView';
import { RegistrationsView } from './features/RegistrationsView';
import { SettingsView } from './features/SettingsView';
import { StudentPortalView } from './features/StudentPortalView';
import { StudentsView } from './features/StudentsView';
import { BillingView } from './features/BillingView';
import { MyInvoicesView } from './features/MyInvoicesView';
import { useApiData } from './hooks/useApiData';
import { useTheme } from './hooks/useTheme';
import { apiClient } from './lib/api';
import type {
  InvoiceDto,
  DormRoom,
  MaintenanceCancelReason,
  MaintenanceDto,
  MaintenanceTicket,
  NotificationDto,
  RegistrationDto,
  Resident,
  RoomDto,
} from './types/dorm';

function mapMaintenanceDtoToTicket(dto: MaintenanceDto): MaintenanceTicket {
  const statusMap: Record<MaintenanceDto['status'], MaintenanceTicket['status']> = {
    NEW: 'new',
    IN_PROGRESS: 'in_progress',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
  };
  return {
    id: dto.id,
    ticketCode: dto.ticketCode,
    roomId: dto.roomId,
    roomCode: dto.roomCode,
    reportedBy: dto.reportedBy ?? '—',
    isOwn: dto.isOwn,
    sharedWithRoom: dto.sharedWithRoom,
    category: dto.category,
    equipment: dto.equipment,
    description: dto.description,
    priority: dto.priority,
    createdAt: dto.createdAt,
    status: statusMap[dto.status],
    closedAt: dto.completedAt ?? dto.cancelledAt ?? undefined,
    resolutionNote: dto.resolutionNote ?? undefined,
    cancelReason: dto.cancelReason ?? undefined,
    cancelNote: dto.cancelNote ?? undefined,
  };
}

function mapBackendRoomToDormRoom(item: RoomDto): DormRoom {
  const statusMap: Record<RoomDto['status'], DormRoom['status']> = {
    AVAILABLE: 'available',
    FULL: 'full',
    MAINTENANCE: 'maintenance',
  };
  const roomTypeLabel =
    item.roomType === 'SERVICE_2'
      ? `PHÒNG ${item.bedCount} GIƯỜNG • DỊCH VỤ`
      : item.roomType === 'AC_4'
        ? `PHÒNG ${item.bedCount} GIƯỜNG • MÁY LẠNH`
        : `PHÒNG ${item.bedCount} GIƯỜNG • TIÊU CHUẨN`;

  return {
    id: item.id,
    building: `Tòa ${item.buildingCode}`,
    roomCode: item.roomCode.startsWith('Phòng')
      ? item.roomCode
      : `Phòng ${item.roomCode}`,
    roomType: roomTypeLabel,
    monthlyPrice: item.monthlyPrice,
    amenities: ['Giường tầng', 'Wi-Fi'],
    status: statusMap[item.status],
    capacity: item.capacity,
    occupied: item.occupiedBeds,
    occupants: [],
  };
}

function AuthenticatedWorkspace() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchValue, setSearchValue] = useState('');
  const isAdmin = user?.role === USER_ROLES.ADMIN;
  const isStaging = import.meta.env.MODE === 'staging';
  // Residents list on staging mock data until its summary API is connected.
  const [residents] = useState<Resident[]>(isStaging && isAdmin ? initialResidents : []);
  const maintenanceApi = useApiData<MaintenanceDto[]>('/api/maintenance');
  const tickets = useMemo<MaintenanceTicket[]>(
    () => (maintenanceApi.data ?? []).map(mapMaintenanceDtoToTicket),
    [maintenanceApi.data],
  );
  const roomsApi = useApiData<RoomDto[]>(isAdmin ? '/api/rooms' : null);
  const rooms = useMemo<DormRoom[]>(() => (roomsApi.data ?? []).map(mapBackendRoomToDormRoom), [roomsApi.data]);
  const inbox = useApiData<NotificationDto[]>('/api/notifications');
  const registrationsApi = useApiData<RegistrationDto[]>(isAdmin ? '/api/registrations' : null);
  const myInvoicesApi = useApiData<InvoiceDto[]>(user?.role === USER_ROLES.STUDENT ? '/api/invoices' : null);

  const unreadNoticeCount = (inbox.data ?? []).filter((n) => !n.readAt).length;
  const unpaidOwnCount = (myInvoicesApi.data ?? []).filter((i) => i.status === 'UNPAID').length;
  const pendingRegCount = (registrationsApi.data ?? []).filter((r) => r.status === 'PENDING').length;

  // Sidebar menu

  const navItems = useMemo<NavItem<string>[]>(() => {
    if (user?.role === USER_ROLES.STUDENT) {
      return [
        {
          id: '/student/portal',
          label: t('studentPortal.navTitle'),
          icon: <Home size={18} />,
        },
        {
          id: '/student/billing',
          label: t('nav.myBilling'),
          icon: <Wallet size={18} />,
          badgeCount: unpaidOwnCount,
        },
        {
          id: '/student/maintenance',
          label: t('nav.maintenance'),
          icon: <Wrench size={18} />,
        },
        {
          id: '/student/notices',
          label: t('nav.notices'),
          icon: <Bell size={18} />,
          badgeCount: unreadNoticeCount,
        },
        {
          id: '/student/settings',
          label: t('nav.settings'),
          icon: <Settings size={18} />,
        },
      ];
    }

    return [
      { id: '/admin/dashboard', label: t('nav.dashboard'), icon: <LayoutGrid size={18} /> },
      { id: '/admin/residents', label: t('nav.residents'), icon: <Users size={18} /> },
      { id: '/admin/rooms', label: t('nav.rooms'), icon: <BedDouble size={18} /> },
      {
        id: '/admin/registrations',
        label: t('nav.registrations'),
        icon: <ClipboardList size={18} />,
        badgeCount: pendingRegCount,
      },
      { id: '/admin/billing', label: t('nav.billing'), icon: <Wallet size={18} /> },
      { id: '/admin/maintenance', label: t('nav.maintenance'), icon: <Wrench size={18} /> },
      {
        id: '/admin/notices',
        label: t('nav.notices'),
        icon: <Bell size={18} />,
        badgeCount: unreadNoticeCount,
      },
      { id: '/admin/settings', label: t('nav.settings'), icon: <Settings size={18} /> },
    ];
  }, [user?.role, t, pendingRegCount, unreadNoticeCount, unpaidOwnCount]);

  const activeNav = location.pathname;
  const pageTitle =
    navItems.find((item) => item.id === activeNav)?.label ?? t('nav.dashboard');

  const roleDisplayMap: Record<UserRole, string> = {
    ADMIN: t('common.adminRole'),
    STUDENT: t('auth.roleStudent'),
  };

  const handleSignOut = logout;

  const handleCreateTicket = (
    ticket: Omit<MaintenanceTicket, 'id' | 'ticketCode' | 'createdAt' | 'status'>,
  ) => {
    void apiClient.post('/api/maintenance', {
      roomId: ticket.roomId,
      category: ticket.category ?? 'Điện',
      equipment: ticket.equipment,
      description: ticket.description,
      priority: ticket.priority ?? 'medium',
      sharedWithRoom: ticket.sharedWithRoom ?? true,
    }).then(() => maintenanceApi.reload()).catch(() => undefined);
  };

  /** The office moves a ticket forward itself: new → in progress → completed, or cancels an open one. */
  const handleStartTicket = (id: string) => {
    void apiClient.patch(`/api/maintenance/${id}/start`, {})
      .then(() => { maintenanceApi.reload(); inbox.reload(); })
      .catch(() => undefined);
  };
  const handleCompleteTicket = (id: string, resolutionNote?: string) => {
    void apiClient.patch(`/api/maintenance/${id}/complete`, {
      resolutionNote: resolutionNote?.trim() || 'Đã xử lý xong',
    }).then(() => { maintenanceApi.reload(); inbox.reload(); }).catch(() => undefined);
  };
  const handleCancelTicket = (id: string, cancelReason: MaintenanceCancelReason, cancelNote?: string) => {
    void apiClient.patch(`/api/maintenance/${id}/cancel`, {
      reason: cancelReason,
      note: cancelNote,
    }).then(() => { maintenanceApi.reload(); inbox.reload(); }).catch(() => undefined);
  };

  const only = (role: UserRole, view: ReactElement) => <ProtectedRoute allowedRoles={[role]}>{view}</ProtectedRoute>;
  const admin = (view: ReactElement) => only(USER_ROLES.ADMIN, view);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppShell
      brandName={t('common.brand')}
      navItems={navItems}
      activeNav={activeNav}
      onSelectNav={(path) => navigate(path)}
      pageTitle={pageTitle}
      searchValue={searchValue}
      onSearchChange={setSearchValue}
      theme={theme}
      onToggleTheme={toggleTheme}
      user={{
        name: user.fullName,
        role: roleDisplayMap[user.role],
      }}
      onSignOut={handleSignOut}
    >
      {isStaging && <p role="status">{t('auth.previewNotice')}</p>}
      {roomsApi.failed && (
        <ConnectionErrorBanner
          title={t('auth.apiOfflineTitle')}
          message={t('auth.apiOfflineFallbackMsg')}
          retryLabel={t('auth.retryBtn')}
          onRetry={roomsApi.reload}
        />
      )}

      <Routes>
        {/* ADMIN */}
        <Route path="/admin/dashboard" element={admin(
          <DashboardView rooms={roomsApi.data} registrations={registrationsApi.data} />,
        )} />
        <Route path="/admin/rooms" element={admin(<RoomsView />)} />
        <Route path="/admin/residents" element={admin(<StudentsView globalSearch={searchValue} />)} />
        <Route path="/admin/registrations" element={admin(<RegistrationsView onChanged={registrationsApi.reload} />)} />
        <Route path="/admin/notices" element={admin(<NoticesView onChanged={inbox.reload} />)} />

        {/* STUDENT */}
        <Route path="/student/portal" element={only(USER_ROLES.STUDENT, <StudentPortalView />)} />
        <Route path="/student/notices" element={only(USER_ROLES.STUDENT, <NoticesView onChanged={inbox.reload} />)} />
        <Route path="/admin/billing" element={admin(<BillingView />)} />
        <Route path="/student/billing" element={only(USER_ROLES.STUDENT, <MyInvoicesView onChanged={myInvoicesApi.reload} />)} />
        <Route path="/admin/maintenance" element={admin(
          <MaintenanceView tickets={tickets} rooms={rooms} residents={residents} onCreateTicket={handleCreateTicket} onStartTicket={handleStartTicket} onCompleteTicket={handleCompleteTicket} onCancelTicket={handleCancelTicket} />,
        )} />
        <Route path="/student/maintenance" element={only(USER_ROLES.STUDENT,
          <MaintenanceView tickets={tickets} rooms={rooms} residents={residents} onCreateTicket={handleCreateTicket} onStartTicket={handleStartTicket} onCompleteTicket={handleCompleteTicket} onCancelTicket={handleCancelTicket} />,
        )} />

        {/* Staging preview on mock data until settings has an API */}
        {isStaging && <>
          <Route path="/admin/settings" element={admin(<SettingsView />)} />
          <Route path="/student/settings" element={only(USER_ROLES.STUDENT, <SettingsView />)} />
        </>}
        <Route
          path="*"
          element={isStaging || activeNav === '/'
            ? <Navigate to={getDefaultRouteForRole(user.role)} replace />
            : <p role="status">{t('auth.pendingIntegration')}</p>}
        />
      </Routes>
    </AppShell>
  );
}

function AppRoutes() {
  const { theme } = useTheme();
  const { user, isLoading } = useAuth();
  if (isLoading) return <progress />;

  return (
    <>
      <Routes>
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={getDefaultRouteForRole(user.role)} replace />
            ) : (
              <LoginPage />
            )
          }
        />
        <Route path="/*" element={user ? <AuthenticatedWorkspace key={user.id} /> : <Navigate to="/login" replace />} />
      </Routes>
      <Toaster
        theme={theme}
        richColors
        position="bottom-right"
        closeButton
        toastOptions={{
          style: {
            fontFamily: 'var(--font-sans)',
            borderRadius: 'var(--radius-md)',
          },
        }}
      />
    </>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
