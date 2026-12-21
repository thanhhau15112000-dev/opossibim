import { useLayoutEffect, useRef, type ReactNode } from 'react';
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
  const navRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  // One pill slides to the active item instead of each item painting its own background.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const pill = indicatorRef.current;
    if (!nav || !pill) return;
    const place = () => {
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
      pill.hidden = !current;
      if (!current) return;
      pill.style.setProperty('--pill-y', `${current.offsetTop}px`);
      pill.style.setProperty('--pill-h', `${current.offsetHeight}px`);
    };
    place();
    // Animate only moves after the first placement, so the pill does not fly in on load.
    const frame = requestAnimationFrame(() => { pill.dataset.ready = 'true'; });
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeId, items]);

  return (
    <aside className={`app-sidebar ${mobileOpen ? 'app-sidebar--open' : ''}`}>
      <div>
        <div className="app-sidebar__brand">
          <span className="app-sidebar__brand-logo" aria-hidden="true">
            <img src={BRAND_LOGO} alt={brandName} className="app-sidebar__brand-img" />
          </span>
          <span className="app-sidebar__brand-name">{brandName}</span>
        </div>

        <nav ref={navRef} className="app-sidebar__nav" aria-label={t('nav.ariaLabel')}>
          <span ref={indicatorRef} className="app-sidebar__pill" aria-hidden="true" hidden />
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
