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
  const inkRef = useRef<HTMLDivElement>(null);

  // One ink layer repeats the menu in inverted colours and is clipped to the active item. Sliding the
  // clip moves the background and the label colour together, so a label is readable at every frame.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const ink = inkRef.current;
    if (!nav || !ink) return;
    const place = () => {
      const current = nav.querySelector<HTMLElement>('[aria-current="page"]');
      ink.hidden = !current;
      if (!current) return;
      ink.style.setProperty('--pill-y', `${current.offsetTop}px`);
      ink.style.setProperty('--pill-h', `${current.offsetHeight}px`);
    };
    place();
    // Animate only moves after the first placement, so the pill does not fly in on load.
    const frame = requestAnimationFrame(() => { ink.dataset.ready = 'true'; });
    const observer = new ResizeObserver(place);
    observer.observe(nav);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeId, items]);

  const itemContent = (item: NavItem<T>) => (
    <>
      <span className="app-sidebar__item-icon" aria-hidden="true">
        {item.icon}
      </span>
      <span className="app-sidebar__item-label">{item.label}</span>
      {item.badgeCount !== undefined && item.badgeCount > 0 && (
        <span className="app-sidebar__badge">{item.badgeCount}</span>
      )}
    </>
  );

  return (
    <aside className={`app-sidebar ${mobileOpen ? 'app-sidebar--open' : ''}`}>
      <div className="app-sidebar__top">
        <div className="app-sidebar__brand">
          <span className="app-sidebar__brand-logo" aria-hidden="true">
            <img src={BRAND_LOGO} alt={brandName} className="app-sidebar__brand-img" />
          </span>
          <span className="app-sidebar__brand-name">{brandName}</span>
        </div>

        <nav ref={navRef} className="app-sidebar__nav" aria-label={t('nav.ariaLabel')}>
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
                {itemContent(item)}
              </button>
            );
          })}
          <div ref={inkRef} className="app-sidebar__ink" aria-hidden="true" hidden>
            <div className="app-sidebar__ink-fill">
              {items.map((item) => (
                <span key={item.id} className="app-sidebar__item">{itemContent(item)}</span>
              ))}
            </div>
          </div>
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
