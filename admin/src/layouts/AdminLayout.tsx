import type { ReactNode } from 'react';
import { USER_ROLES, type UserRole } from '@opossibim/shared';
import { useAuth } from '../context/auth-context.ts';
import { LoginPage } from '../pages/LoginPage.tsx';

export type AdminSection =
  | 'dashboard'
  | 'students'
  | 'registrations'
  | 'rooms'
  | 'stays'
  | 'invoices'
  | 'maintenance';

interface NavItem {
  id: AdminSection;
  label: string;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Tổng quan vận hành', roles: [USER_ROLES.ADMIN] },
  { id: 'students', label: 'Hồ sơ sinh viên', roles: [USER_ROLES.ADMIN] },
  { id: 'registrations', label: 'Đơn đăng ký nội trú', roles: [USER_ROLES.ADMIN] },
  { id: 'rooms', label: 'Phòng & Giường', roles: [USER_ROLES.ADMIN] },
  { id: 'stays', label: 'Quản lý lưu trú', roles: [USER_ROLES.ADMIN] },
  { id: 'invoices', label: 'Khoản thu & Công nợ', roles: [USER_ROLES.ADMIN] },
  {
    id: 'maintenance',
    label: 'Yêu cầu bảo trì',
    roles: [USER_ROLES.ADMIN, USER_ROLES.TECHNICIAN],
  },
];

interface AdminLayoutProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  children: ReactNode;
}

export function AdminLayout({
  activeSection,
  onSelectSection,
  children,
}: AdminLayoutProps) {
  const { isAuthenticated, user, logout } = useAuth();

  if (!isAuthenticated || !user) {
    return <LoginPage />;
  }

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentItem = visibleItems.find((item) => item.id === activeSection);

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          Opossibim Admin
          <span>Quản lý Ký túc xá</span>
        </div>

        <nav className="admin-nav" aria-label="Điều hướng quản trị">
          {visibleItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-nav-item ${
                item.id === activeSection ? 'active' : ''
              }`}
              onClick={() => onSelectSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="admin-main">
        <header className="admin-header">
          <h1 className="admin-header-title">
            {currentItem?.label ?? 'Bảng điều khiển'}
          </h1>

          <div className="admin-user-bar">
            <span>{user.fullName}</span>
            <span className="role-badge">{user.role}</span>
            <button type="button" className="btn" onClick={logout}>
              Đăng xuất
            </button>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
