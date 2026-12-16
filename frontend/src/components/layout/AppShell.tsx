import { useState, type ReactNode } from 'react';
import type { Theme } from '../../hooks/useTheme';
import { Sidebar, type NavItem } from './Sidebar';
import { TopHeader } from './TopHeader';
import './layout.css';

export interface AppShellProps<T extends string> {
  brandName?: string;
  navItems: NavItem<T>[];
  activeNav: T;
  onSelectNav: (id: T) => void;
  pageTitle: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  theme: Theme;
  onToggleTheme: () => void;
  user: {
    name: string;
    role: string;
  };
  children: ReactNode;
}

/**
 * Authenticated SaaS dashboard shell composing Sidebar, TopHeader, and main canvas.
 */
export function AppShell<T extends string>({
  brandName,
  navItems,
  activeNav,
  onSelectNav,
  pageTitle,
  searchValue,
  onSearchChange,
  theme,
  onToggleTheme,
  user,
  children,
}: AppShellProps<T>) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      {mobileOpen && (
        <div
          className="app-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <Sidebar
        brandName={brandName}
        items={navItems}
        activeId={activeNav}
        onSelect={(id) => {
          onSelectNav(id);
          setMobileOpen(false);
        }}
        user={user}
        mobileOpen={mobileOpen}
      />

      <div className="app-main">
        <TopHeader
          title={pageTitle}
          searchValue={searchValue}
          onSearchChange={onSearchChange}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onToggleMobileMenu={() => setMobileOpen((prev) => !prev)}
        />
        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
