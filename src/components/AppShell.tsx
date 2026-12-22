import { useState } from 'react';
import type { ReactNode } from 'react';
import type { AppPage, UserProfile } from '../types';
import { BrandLogo } from './BrandLogo';

interface AppShellProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  user: UserProfile;
  onOpenSettings: () => void;
  onLogout: () => void;
  breadcrumb: string;
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  icon: string;
  violetIcon?: boolean;
}> = [
  { id: 'dashboard', label: 'Overview', icon: 'dashboard' },
  { id: 'tasks', label: 'Tugas & SMART', icon: 'task_alt' },
  { id: 'courses', label: 'Mata Kuliah', icon: 'menu_book' },
  { id: 'spk', label: 'Perbandingan SPK', icon: 'compare_arrows' },
  { id: 'sync', label: 'Sinkronisasi SIMAK', icon: 'sync' },
  { id: 'assistant', label: 'Asisten AI', icon: 'auto_awesome', violetIcon: true },
];

export function AppShell({
  activePage,
  onNavigate,
  user,
  onOpenSettings,
  onLogout,
  breadcrumb,
  title,
  subtitle,
  headerRight,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const handleNavClick = (page: AppPage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 bg-background/80 z-40 lg:hidden transition-opacity duration-surface-enter"
        />
      )}

      {/* Collapsible Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 bg-sidebar border-r border-border flex flex-col justify-between p-gutter-md transform transition-all duration-surface-enter shrink-0 lg:static lg:min-h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${desktopCollapsed ? 'lg:w-[72px]' : 'w-60'}`}
      >
        <div className="flex flex-col gap-gutter-lg">
          {/* Brand Area */}
          <div className="flex items-center justify-between px-2 pt-1 gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson rounded"
            >
              <BrandLogo size="sm" showLabel={!desktopCollapsed} />
            </button>

            <button
              type="button"
              onClick={() => setDesktopCollapsed((prev) => !prev)}
              aria-label="Ciutkan atau lebarkan sidebar"
              className="hidden lg:inline-flex p-1 rounded text-on-surface-secondary hover:bg-surface hover:text-on-surface transition-colors duration-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {desktopCollapsed ? 'chevron_right' : 'chevron_left'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu"
              className="lg:hidden p-1 text-on-surface-secondary hover:text-on-surface shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Navigasi utama" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleNavClick(item.id)}
                  className={`group relative flex items-center gap-3 py-2.5 rounded font-label text-label-lg transition-all duration-state-change text-left w-full ${
                    desktopCollapsed ? 'lg:justify-center lg:px-2 px-3' : 'px-3'
                  } ${
                    isActive
                      ? 'bg-crimson-tint border border-crimson/30 text-crimson-text'
                      : 'border border-transparent text-on-surface-secondary hover:bg-surface hover:text-on-surface'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute left-0 top-1/2 -translate-y-1/2 w-[3px] rounded-r bg-crimson transition-all duration-300 ease-out ${
                      isActive ? 'h-5 opacity-100' : 'h-0 opacity-0'
                    }`}
                  />
                  <span
                    className={`material-symbols-outlined text-[20px] shrink-0 transition-transform duration-state-change ${
                      isActive
                        ? 'scale-105'
                        : item.violetIcon
                          ? 'text-ai-violet-text group-hover:scale-105'
                          : 'group-hover:text-crimson-text group-hover:scale-105'
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className={desktopCollapsed ? 'lg:hidden truncate' : 'truncate'}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Section */}
        <div className="pt-gutter-md border-t border-border flex flex-col gap-gutter-sm">
          <div
            className={`flex items-center gap-2.5 px-2 py-1.5 ${
              desktopCollapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-surface-elevated border border-border flex items-center justify-center font-mono text-mono-sm text-on-surface shrink-0">
              {user.initials}
            </div>
            <div className={`min-w-0 flex-1 ${desktopCollapsed ? 'lg:hidden' : ''}`}>
              <p className="font-label text-label-sm text-on-surface truncate">{user.name}</p>
              <p className="font-body text-body-sm text-on-surface-muted truncate">{user.email}</p>
            </div>
          </div>

          <div className={`flex items-center gap-1 ${desktopCollapsed ? 'lg:hidden' : ''}`}>
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded text-on-surface-secondary hover:bg-surface hover:text-on-surface font-label text-label-sm transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                settings
              </span>
              <span>Pengaturan</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded text-on-surface-secondary hover:bg-critical-tint hover:text-critical font-label text-label-sm transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                logout
              </span>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Page Header */}
        <header className="bg-background-secondary border-b border-border px-gutter-md lg:px-gutter-xl py-gutter-md">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Buka navigasi"
                className="lg:hidden p-2 rounded bg-surface border border-border text-on-surface shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  menu
                </span>
              </button>
              <div className="min-w-0">
                <p className="font-label text-label-sm text-on-surface-muted truncate">
                  {breadcrumb}
                </p>
                <h1 className="font-headline text-headline-lg text-on-surface truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="font-body text-body-sm text-on-surface-secondary">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {headerRight && (
              <div className="flex items-center gap-gutter-sm shrink-0">{headerRight}</div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-lg pb-24">
          <div
            key={activePage}
            className="tw-page-enter max-w-[1280px] mx-auto flex flex-col gap-gutter-lg"
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
