import { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  API_ENDPOINTS,
  USER_ROLES,
  type ApiResponse,
  type UserRole,
} from '@opossibim/shared';
import { Toaster } from 'sonner';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import type { NavItem } from './components/layout/Sidebar';
import { ConnectionErrorBanner } from './components/ui';
import { AuthProvider } from './context/AuthContext';
import { getDefaultRouteForRole, useAuth } from './context/authHelpers';
import {
  initialInvoices,
  initialMaintenance,
  initialNotices,
  initialRegistrations,
  initialResidents,

} from './data/mockData';
import { AttendanceView } from './features/AttendanceView';
import { ClassesView } from './features/ClassesView';
import { DashboardView } from './features/DashboardView';
import { LoginPage } from './features/LoginPage';
import { NoticesView } from './features/NoticesView';
import { RegistrationsView } from './features/RegistrationsView';
import { SettingsView } from './features/SettingsView';
import { StudentPortalView } from './features/StudentPortalView';
import { StudentsView } from './features/StudentsView';
import { TuitionView } from './features/TuitionView';
import { useTheme } from './hooks/useTheme';
import { apiClient } from './lib/api';
import type {
  DormInvoice,
  DormRegistration,
  DormRoom,
  MaintenanceTicket,
  NavSection,
  NoticeItem,
  Resident,
} from './types/student';

interface BackendRoomDto {
  id: string;
  buildingCode: string;
  buildingName: string;
  roomCode: string;
  roomType: string;
  capacity: number;
  monthlyPrice: number;
  status: 'AVAILABLE' | 'FULL' | 'MAINTENANCE';
  occupiedBeds: number;
  occupants: { fullName: string }[];
}

function mapBackendRoomToDormRoom(item: BackendRoomDto): DormRoom {
  const statusMap: Record<BackendRoomDto['status'], DormRoom['status']> = {
    AVAILABLE: 'available',
    FULL: 'full',
    MAINTENANCE: 'maintenance',
  };
  const roomTypeLabel =
    item.roomType === 'SERVICE_2'
      ? 'PHÒNG 2 GIƯỜNG • DỊCH VỤ'
      : item.roomType === 'AC_4'
        ? 'PHÒNG 4 GIƯỜNG • MÁY LẠNH'
        : 'PHÒNG 4 GIƯỜNG • TIÊU CHUẨN';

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
    occupants: item.occupants.map((o) => o.fullName),
  };
}

function AuthenticatedWorkspace() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchValue, setSearchValue] = useState('');
  const [residents, setResidents] = useState<Resident[]>(import.meta.env.MODE === 'staging' && user?.role === USER_ROLES.ADMIN ? initialResidents : []);
  const [rooms, setRooms] = useState<DormRoom[]>([]);
  const [registrations, setRegistrations] =
    useState<DormRegistration[]>(import.meta.env.MODE === 'staging' && user?.role === USER_ROLES.ADMIN ? initialRegistrations : []);
  const [invoices, setInvoices] = useState<DormInvoice[]>(import.meta.env.MODE === 'staging' && user?.role === USER_ROLES.ADMIN ? initialInvoices : []);
  const [tickets, setTickets] = useState<MaintenanceTicket[]>(import.meta.env.MODE === 'staging' && user?.role === USER_ROLES.ADMIN ? initialMaintenance : []);
  const [notices, setNotices] = useState<NoticeItem[]>(import.meta.env.MODE === 'staging' && user?.role === USER_ROLES.ADMIN ? initialNotices : []);
  const [apiWarning, setApiWarning] = useState<string | null>(null);

  const loadRoomsFromApi = useCallback(async () => {
    if (user?.role !== USER_ROLES.ADMIN) {
      return;
    }
    try {
      const res = await apiClient.get<ApiResponse<BackendRoomDto[]>>(
        API_ENDPOINTS.ROOMS,
      );
      if (Array.isArray(res.data)) {
        setRooms(res.data.map(mapBackendRoomToDormRoom));
      }
      setApiWarning(null);
    } catch {
      setApiWarning(t('auth.apiOfflineFallbackMsg'));
    }
  }, [user, t]);

  useEffect(() => {
    if (user?.role !== USER_ROLES.ADMIN) return;
    let cancelled = false;
    apiClient
      .get<ApiResponse<BackendRoomDto[]>>(API_ENDPOINTS.ROOMS)
      .then((res) => {
        if (cancelled) return;
        if (Array.isArray(res.data)) {
          setRooms(res.data.map(mapBackendRoomToDormRoom));
        }
        setApiWarning(null);
      })
      .catch(() => {
        if (!cancelled) {
          setApiWarning(t('auth.apiOfflineFallbackMsg'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user, t]);

  const unreadNoticeCount = notices.filter((n) => !n.read).length;
  const pendingRegCount = registrations.filter((r) => r.status === 'pending').length;

  const pushSystemNotice = (title: string, body: string, tag: string) => {
    setNotices((prev) => [
      {
        id: String(Date.now()),
        title,
        date: new Date().toLocaleDateString('vi-VN'),
        body,
        tags: [tag],
        read: false,
      },
      ...prev,
    ]);
  };

  // Role-based route prefix & Sidebar menu
  const rolePrefix =
    user?.role === USER_ROLES.TECHNICIAN
      ? '/technician'
      : user?.role === USER_ROLES.STUDENT
        ? '/student'
        : '/admin';

  const navItems = useMemo<NavItem<string>[]>(() => {
    if (user?.role === USER_ROLES.TECHNICIAN) {
      return [
        {
          id: '/technician/maintenance',
          label: t('nav.maintenance'),
          icon: <Wrench size={18} />,
        },
        {
          id: '/technician/notices',
          label: t('nav.notices'),
          icon: <Bell size={18} />,
          badgeCount: unreadNoticeCount,
        },
        {
          id: '/technician/settings',
          label: t('nav.settings'),
          icon: <Settings size={18} />,
        },
      ];
    }

    if (user?.role === USER_ROLES.STUDENT) {
      return [
        {
          id: '/student/portal',
          label: t('studentPortal.navTitle'),
          icon: <Home size={18} />,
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
  }, [user?.role, t, pendingRegCount, unreadNoticeCount]);

  const activeNav = location.pathname;
  const pageTitle =
    navItems.find((item) => item.id === activeNav)?.label ?? t('nav.dashboard');

  const roleDisplayMap: Record<UserRole, string> = {
    ADMIN: t('common.adminRole'),
    TECHNICIAN: t('auth.roleTech'),
    STUDENT: t('auth.roleStudent'),
  };

  const handleNavigateSection = (section: NavSection) => {
    navigate(`${rolePrefix}/${section}`);
  };

  const handleSignOut = logout;

  // Domain state handlers
  const handleAddResident = (newResident: Omit<Resident, 'id'>) => {
    setResidents((prev) => [{ ...newResident, id: String(Date.now()) }, ...prev]);
    setRooms((prev) =>
      prev.map((r) => {
        if (!r.roomCode.includes(newResident.roomCode) || r.occupied >= r.capacity) {
          return r;
        }
        const nextOccupied = Math.min(r.capacity, r.occupied + 1);
        return {
          ...r,
          occupied: nextOccupied,
          status: nextOccupied >= r.capacity ? 'full' : 'available',
          occupants: [...r.occupants, newResident.name],
        };
      }),
    );
    pushSystemNotice(
      `Thêm sinh viên nội trú — ${newResident.name}`,
      `${newResident.studentCode} đã được xếp vào ${newResident.building} • ${newResident.roomCode} (${newResident.bedCode}).`,
      'Sinh viên nội trú',
    );
  };

  const handleTransferResident = (
    id: string,
    building: string,
    roomCode: string,
    bedCode: string,
  ) => {
    const target = residents.find((r) => r.id === id);
    setResidents((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, building, roomCode, bedCode, stayStatus: 'staying' } : r,
      ),
    );
    if (target) {
      pushSystemNotice(
        `Chuyển phòng — ${target.name}`,
        `Đã chuyển từ ${target.roomCode} (${target.bedCode}) sang ${building} • ${roomCode} (${bedCode}).`,
        'Lưu trú',
      );
    }
  };

  const handleCollectResidentFee = (id: string) => {
    const target = residents.find((r) => r.id === id);
    setResidents((prev) =>
      prev.map((r) => (r.id === id ? { ...r, feeStatus: 'paid' } : r)),
    );
    if (target) {
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.studentName === target.name
            ? { ...inv, paidAmount: inv.totalAmount, status: 'paid' }
            : inv,
        ),
      );
    }
  };

  const handleCheckoutResident = (id: string) => {
    const target = residents.find((r) => r.id === id);
    setResidents((prev) =>
      prev.map((r) => (r.id === id ? { ...r, stayStatus: 'checked_out' } : r)),
    );
    if (target) {
      pushSystemNotice(
        `Hoàn tất trả phòng — ${target.name}`,
        `Sinh viên ${target.studentCode} đã thanh lý hợp đồng và bàn giao giường ${target.roomCode} (${target.bedCode}).`,
        'Lưu trú',
      );
    }
  };

  const handleAddRoom = async (newRoom: Omit<DormRoom, 'id'>) => {
    const roomType = newRoom.roomType.includes('DỊCH VỤ') ? 'SERVICE_2'
      : newRoom.roomType.includes('MÁY LẠNH') ? 'AC_4' : 'STANDARD_4';
    const result = await apiClient.post<ApiResponse<{ id: string }>>(API_ENDPOINTS.ROOMS, {
      buildingCode: newRoom.building.replace(/^Tòa\s+/i, ''),
      roomCode: newRoom.roomCode.replace(/^Phòng\s+/i, ''),
      roomType,
      monthlyPrice: newRoom.monthlyPrice,
      capacity: newRoom.capacity,
    });
    if (!result.data?.id) throw new Error('Missing room ID');
    await loadRoomsFromApi();
  };

  const handleAssignStudentToRoom = (
    roomId: string,
    studentName: string,
    bedCode: string,
  ) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    if (!targetRoom || targetRoom.occupied >= targetRoom.capacity) return;
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const nextOccupied = Math.min(r.capacity, r.occupied + 1);
        return {
          ...r,
          occupied: nextOccupied,
          status: nextOccupied >= r.capacity ? 'full' : 'available',
          occupants: [...r.occupants, studentName],
        };
      }),
    );
    pushSystemNotice(
      `Xếp giường thành công — ${targetRoom.roomCode} (${bedCode})`,
      `Sinh viên ${studentName} đã được xếp vào ${targetRoom.building} • ${targetRoom.roomCode} (${bedCode}).`,
      'Phòng & Giường',
    );
  };

  const handleToggleRoomMaintenance = (roomId: string) => {
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const nextStatus =
          r.status === 'maintenance'
            ? r.occupied >= r.capacity
              ? 'full'
              : 'available'
            : 'maintenance';
        return { ...r, status: nextStatus };
      }),
    );
  };

  const handleUpdateRoom = (
    roomId: string,
    patch: Partial<
      Pick<
        DormRoom,
        'building' | 'roomCode' | 'roomType' | 'monthlyPrice' | 'capacity' | 'amenities'
      >
    >,
  ) => {
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const nextCapacity = Math.max(r.occupied, patch.capacity ?? r.capacity);
        const nextStatus =
          r.status === 'maintenance'
            ? 'maintenance'
            : r.occupied >= nextCapacity
              ? 'full'
              : 'available';
        return { ...r, ...patch, capacity: nextCapacity, status: nextStatus };
      }),
    );
  };

  const handleTransferBedOccupant = (
    fromRoomId: string,
    occupantName: string,
    toRoomId: string,
  ) => {
    const fromRoom = rooms.find((r) => r.id === fromRoomId);
    const toRoom = rooms.find((r) => r.id === toRoomId);
    if (!fromRoom || !toRoom || toRoom.occupied >= toRoom.capacity) return;

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === fromRoomId) {
          const nextOccupants = r.occupants.filter((name) => name !== occupantName);
          return {
            ...r,
            occupants: nextOccupants,
            occupied: nextOccupants.length,
            status: r.status === 'maintenance' ? 'maintenance' : 'available',
          };
        }
        if (r.id === toRoomId) {
          const nextOccupants = [...r.occupants, occupantName];
          const nextOccupied = Math.min(r.capacity, nextOccupants.length);
          return {
            ...r,
            occupants: nextOccupants,
            occupied: nextOccupied,
            status: nextOccupied >= r.capacity ? 'full' : 'available',
          };
        }
        return r;
      }),
    );
    pushSystemNotice(
      `Chuyển giường — ${occupantName}`,
      `Đã chuyển từ ${fromRoom.roomCode} sang ${toRoom.roomCode}.`,
      'Phòng & Giường',
    );
  };

  const handleCheckoutBedOccupant = (roomId: string, occupantName: string) => {
    const targetRoom = rooms.find((r) => r.id === roomId);
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id !== roomId) return r;
        const nextOccupants = r.occupants.filter((name) => name !== occupantName);
        return {
          ...r,
          occupants: nextOccupants,
          occupied: nextOccupants.length,
          status: r.status === 'maintenance' ? 'maintenance' : 'available',
        };
      }),
    );
    setResidents((prev) =>
      prev.map((res) =>
        res.name === occupantName ? { ...res, stayStatus: 'checked_out' } : res,
      ),
    );
    if (targetRoom) {
      pushSystemNotice(
        `Trả phòng — ${occupantName}`,
        `Sinh viên ${occupantName} đã trả giường tại ${targetRoom.roomCode}.`,
        'Lưu trú',
      );
    }
  };

  const handleApproveRegistration = (
    id: string,
    assignment?: { roomId: string; bedCode: string },
  ) => {
    const target = registrations.find((r) => r.id === id);
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'approved', rejectReason: undefined } : r,
      ),
    );
    if (target && assignment) {
      const assignedRoom = rooms.find((r) => r.id === assignment.roomId);
      if (assignedRoom && assignedRoom.occupied < assignedRoom.capacity) {
        setRooms((prev) =>
          prev.map((r) => {
            if (r.id !== assignment.roomId) return r;
            const nextOccupied = Math.min(r.capacity, r.occupied + 1);
            return {
              ...r,
              occupied: nextOccupied,
              status: nextOccupied >= r.capacity ? 'full' : 'available',
              occupants: [...r.occupants, target.studentName],
            };
          }),
        );
        setResidents((prev) => {
          if (prev.some((res) => res.studentCode === target.studentCode)) return prev;
          return [
            {
              id: `res-${id}`,
              studentCode: target.studentCode,
              name: target.studentName,
              phone: '',
              building: assignedRoom.building,
              roomCode: assignedRoom.roomCode.replace(/^Phòng\s+/i, ''),
              bedCode: assignment.bedCode,
              stayStatus: 'staying',
              feeStatus: 'unpaid',
            },
            ...prev,
          ];
        });
        pushSystemNotice(
          `Đã duyệt & xếp phòng — ${target.studentName}`,
          `${target.studentCode} đã được duyệt vào ${assignedRoom.building} • ${assignedRoom.roomCode} (${assignment.bedCode}).`,
          'Đăng ký nội trú',
        );
        return;
      }
    }
    if (target) {
      pushSystemNotice(
        `Đã duyệt đơn nội trú — ${target.studentName}`,
        `Đơn đăng ký ${target.preferredBuilding} (${target.roomType}) của ${target.studentCode} đã được phê duyệt.`,
        'Đăng ký nội trú',
      );
    }
  };

  const handleUndoRegistrationDecision = (id: string, assignedRoomId?: string) => {
    const target = registrations.find((r) => r.id === id);
    setRegistrations((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, status: 'pending', rejectReason: undefined } : r,
      ),
    );
    if (target && assignedRoomId) {
      setRooms((prev) =>
        prev.map((r) => {
          if (r.id !== assignedRoomId) return r;
          const nextOccupants = r.occupants.filter((n) => n !== target.studentName);
          return {
            ...r,
            occupants: nextOccupants,
            occupied: nextOccupants.length,
            status: r.status === 'maintenance' ? 'maintenance' : 'available',
          };
        }),
      );
      setResidents((prev) => prev.filter((res) => res.id !== `res-${id}`));
    }
  };

  const handleSubmitStudentRegistration = (reg: {
    studentCode: string;
    studentName: string;
    preferredBuilding: string;
    roomType: string;
  }) => {
    setRegistrations((prev) => [
      {
        id: String(Date.now()),
        studentCode: reg.studentCode,
        ownerUserId: user?.id,
        studentName: reg.studentName,
        preferredBuilding: reg.preferredBuilding,
        roomType: reg.roomType,
        submittedAt: new Date().toLocaleDateString('vi-VN'),
        status: 'pending',
      },
      ...prev,
    ]);
    pushSystemNotice(
      `Đơn đăng ký nội trú mới — ${reg.studentName}`,
      `${reg.studentCode} đã nộp đơn đăng ký ${reg.preferredBuilding} (${reg.roomType}).`,
      'Đăng ký nội trú',
    );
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

  const handleSendDebtReminder = (invoice: DormInvoice) => {
    const remaining = Math.max(0, invoice.totalAmount - invoice.paidAmount);
    pushSystemNotice(
      `Nhắc thanh toán hóa đơn ${invoice.invoiceCode}`,
      `Sinh viên ${invoice.studentName} (Phòng ${invoice.roomCode}) còn công nợ ${remaining.toLocaleString('vi-VN')}đ kỳ ${invoice.period}.`,
      'Nhắc nợ',
    );
  };

  const handleCreateTicket = (
    ticket: Omit<MaintenanceTicket, 'id' | 'ticketCode' | 'createdAt' | 'status'>,
  ) => {
    const nextCode = `BT-${new Date().getFullYear()}-${String(tickets.length + 1).padStart(3, '0')}`;
    setTickets((prev) => [
      {
        ...ticket,
        ownerUserId: user?.id,
        id: String(Date.now()),
        ticketCode: nextCode,
        createdAt: new Date().toLocaleDateString('vi-VN'),
        status: 'new',
      },
      ...prev,
    ]);
  };

  const handleAssignTicket = (id: string, technician: string, assignNote?: string) => {
    const target = tickets.find((tk) => tk.id === id);
    setTickets((prev) =>
      prev.map((tk) =>
        tk.id === id
          ? { ...tk, status: 'in_progress', technician, assignNote: assignNote || undefined }
          : tk,
      ),
    );
    if (target) {
      pushSystemNotice(
        `Phân công xử lý ${target.ticketCode} (Phòng ${target.roomCode})`,
        `Đã giao kỹ thuật viên ${technician} kiểm tra thiết bị "${target.equipment}".`,
        'Bảo trì',
      );
    }
  };

  const handleCompleteTicket = (
    id: string,
    resolutionNote: string,
    repairCost?: number,
  ) => {
    const target = tickets.find((tk) => tk.id === id);
    setTickets((prev) =>
      prev.map((tk) =>
        tk.id === id
          ? {
              ...tk,
              status: 'completed',
              resolutionNote,
              repairCost: repairCost && repairCost > 0 ? repairCost : undefined,
            }
          : tk,
      ),
    );
    if (target) {
      pushSystemNotice(
        `Hoàn tất bảo trì ${target.ticketCode} (Phòng ${target.roomCode})`,
        `Thiết bị "${target.equipment}" đã hoàn thành nghiệm thu: ${resolutionNote}`,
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

  const handleAddNotice = (title: string, body: string, tags: string[]) => {
    setNotices((prev) => [
      {
        id: String(Date.now()),
        title,
        date: new Date().toLocaleDateString('vi-VN'),
        body,
        tags,
        read: false,
      },
      ...prev,
    ]);
  };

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
      {import.meta.env.MODE === 'staging' && <p role="status">{t('auth.previewNotice')}</p>}
      {apiWarning && (
        <ConnectionErrorBanner
          title={t('auth.apiOfflineTitle')}
          message={apiWarning}
          retryLabel={t('auth.retryBtn')}
          onRetry={() => void loadRoomsFromApi()}
        />
      )}

      <Routes>
        {/* ADMIN Routes */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <DashboardView
                rooms={rooms}
                registrations={registrations}
                invoices={invoices}
                tickets={tickets}
                onNavigate={handleNavigateSection}
                onQuickApprove={handleApproveRegistration}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/rooms"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <ClassesView
                rooms={rooms}
                residents={residents}
                registrations={registrations}
                onAddRoom={handleAddRoom}
                onAssignStudent={handleAssignStudentToRoom}
                onToggleMaintenance={handleToggleRoomMaintenance}
                onUpdateRoom={handleUpdateRoom}
                onTransferOccupant={handleTransferBedOccupant}
                onCheckoutOccupant={handleCheckoutBedOccupant}
              />
            </ProtectedRoute>
          }
        />
        {import.meta.env.MODE === 'staging' && <>
        <Route
          path="/admin/residents"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <StudentsView
                residents={residents}
                rooms={rooms}
                invoices={invoices}
                globalSearch={searchValue}
                onAddResident={handleAddResident}
                onTransferResident={handleTransferResident}
                onCollectFee={handleCollectResidentFee}
                onCheckoutResident={handleCheckoutResident}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/registrations"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <RegistrationsView
                registrations={registrations}
                rooms={rooms}
                onApprove={handleApproveRegistration}
                onReject={handleRejectRegistration}
                onUndo={handleUndoRegistrationDecision}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/billing"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <TuitionView
                invoices={invoices}
                residents={residents}
                onCreateInvoice={handleCreateInvoice}
                onSendReminder={handleSendDebtReminder}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/maintenance"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <AttendanceView
                tickets={tickets}
                rooms={rooms}
                onCreateTicket={handleCreateTicket}
                onAssignTicket={handleAssignTicket}
                onCompleteTicket={handleCompleteTicket}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/notices"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <NoticesView
                notices={notices}
                onToggleRead={handleToggleNoticeRead}
                onMarkAllRead={handleMarkAllNoticesRead}
                onAddNotice={handleAddNotice}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
              <SettingsView />
            </ProtectedRoute>
          }
        />

        {/* TECHNICIAN Routes */}
        <Route
          path="/technician/maintenance"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.TECHNICIAN]}>
              <AttendanceView
                tickets={tickets}
                rooms={rooms}
                onCreateTicket={handleCreateTicket}
                onAssignTicket={handleAssignTicket}
                onCompleteTicket={handleCompleteTicket}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/technician/notices"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.TECHNICIAN]}>
              <NoticesView
                notices={notices}
                onToggleRead={handleToggleNoticeRead}
                onMarkAllRead={handleMarkAllNoticesRead}
                onAddNotice={handleAddNotice}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/technician/settings"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.TECHNICIAN]}>
              <SettingsView />
            </ProtectedRoute>
          }
        />

        {/* STUDENT Routes */}
        <Route
          path="/student/portal"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.STUDENT]}>
              <StudentPortalView
                residents={residents}
                registrations={registrations}
                invoices={invoices}
                tickets={tickets}
                onSubmitRegistration={handleSubmitStudentRegistration}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/maintenance"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.STUDENT]}>
              <AttendanceView
                tickets={tickets}
                rooms={rooms}
                residents={residents}
                onCreateTicket={handleCreateTicket}
                onAssignTicket={handleAssignTicket}
                onCompleteTicket={handleCompleteTicket}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/notices"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.STUDENT]}>
              <NoticesView
                notices={notices}
                onToggleRead={handleToggleNoticeRead}
                onMarkAllRead={handleMarkAllNoticesRead}
                onAddNotice={handleAddNotice}
              />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/settings"
          element={
            <ProtectedRoute allowedRoles={[USER_ROLES.STUDENT]}>
              <SettingsView />
            </ProtectedRoute>
          }
        />

        </>}
        <Route
          path="*"
          element={import.meta.env.MODE === 'staging' || activeNav === '/'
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
