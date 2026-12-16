import type { ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BRAND_LOGO } from '../../assets';
import { Avatar, Button } from '../ui';
import './layout.css';

export interface NavItem<T extends string> {
  id: T;
  label: string;
  icon: ReactNode;
  badgeCount?: number;
}

export interface SidebarProps<T extends string> {
  brandName?: string;
  items: NavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  user: {
    name: string;
    role: string;
  };
  onSignOut?: () => void;
  mobileOpen?: boolean;
}

/**
 * Fixed 256px left navigation sidebar with optional unread count pill on tabs.
 */
export function Sidebar<T extends string>({
  brandName = 'Opossibim',
  items,
  activeId,
  onSelect,
  user,
  onSignOut,
  mobileOpen = false,
}: SidebarProps<T>) {
  const { t } = useTranslation();

  return (
    <aside className={`app-sidebar ${mobileOpen ? 'app-sidebar--open' : ''}`}>
      <div>
        <div className="app-sidebar__brand">
          <span className="app-sidebar__brand-logo" aria-hidden="true">
            <img src={BRAND_LOGO} alt={brandName} className="app-sidebar__brand-img" />
          </span>
          <span className="app-sidebar__brand-name">{brandName}</span>
        </div>

        <nav className="app-sidebar__nav" aria-label={t('nav.ariaLabel')}>
          {items.map((item) => {
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                className={`app-sidebar__item ${active ? 'app-sidebar__item--active' : ''}`}
                onClick={() => onSelect(item.id)}
              >
                <span className="app-sidebar__item-icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="app-sidebar__item-label">{item.label}</span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="app-sidebar__badge">{item.badgeCount}</span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="app-sidebar__footer">
        <div className="app-sidebar__user">
          <Avatar name={user.name} />
          <div className="app-sidebar__user-meta">
            <span className="app-sidebar__user-name">{user.name}</span>
            <span className="app-sidebar__user-role">{user.role}</span>
          </div>
        </div>
        <Button
          variant="outline"
          size="md"
          fullWidth
          icon={<LogOut size={16} />}
          onClick={onSignOut}
        >
          {t('common.signOut')}
        </Button>
      </div>
    </aside>
  );
}
