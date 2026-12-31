import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarPlus,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Settings,
  Sun,
  Ticket,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppRoute } from '../types/queue';
import { NotificationDrawer } from './NotificationDrawer';

interface WorkspaceShellProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  mode: 'visitor' | 'staff';
}

interface NavItem {
  route: AppRoute;
  label: string;
  Icon: typeof LayoutDashboard;
}

const VISITOR_NAV: NavItem[] = [
  { route: 'visitor-dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { route: 'generate-token', label: 'Generate Token', Icon: Ticket },
  { route: 'book-appointment', label: 'Book Appointment', Icon: CalendarPlus },
  { route: 'live-tracking', label: 'Live Tracking', Icon: Activity },
  { route: 'history', label: 'Booking History', Icon: History },
  { route: 'display', label: 'Lobby Display', Icon: Monitor },
];

const STAFF_NAV: NavItem[] = [
  { route: 'staff-dashboard', label: 'Staff Dashboard', Icon: LayoutDashboard },
  { route: 'queue-management', label: 'Queue Console', Icon: ListChecks },
  { route: 'analytics', label: 'Analytics', Icon: BarChart3 },
  { route: 'settings', label: 'Admin Settings', Icon: Settings },
  { route: 'display', label: 'Lobby Display', Icon: Monitor },
];

export function WorkspaceShell({ title, subtitle, actions, children, mode }: WorkspaceShellProps) {
  const {
    route,
    navigate,
    user,
    profile,
    isStaff,
    darkMode,
    toggleDarkMode,
    online,
    notifications,
    unreadCount,
    logout,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = mode === 'staff' ? STAFF_NAV : VISITOR_NAV;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="text-lg font-bold tracking-tight text-[#0F1E36] dark:text-white whitespace-nowrap"
        >
          QueueEase
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-500 hover:text-slate-800 dark:hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        <p className="px-3 mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {mode === 'staff' ? 'Staff Workspace' : 'Visitor Portal'}
        </p>
        {navItems.map(({ route: target, label, Icon }) => {
          const active = route === target;
          return (
            <button
              key={target}
              type="button"
              onClick={() => {
                navigate(target);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0F1E36] text-white dark:bg-[#2563EB]'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}

        {isStaff && (
          <div className="pt-5 mt-5 border-t border-slate-200 dark:border-slate-800">
            <p className="px-3 mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Switch View
            </p>
            <button
              type="button"
              onClick={() => {
                navigate(mode === 'staff' ? 'visitor-dashboard' : 'staff-dashboard');
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-[#2563EB] dark:text-blue-400 hover:bg-[#E8F0FE]/60 dark:hover:bg-blue-950/30 transition-colors whitespace-nowrap"
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>{mode === 'staff' ? 'Visitor Portal' : 'Staff Console'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-xs px-1">
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              online ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {online ? 'Connected' : 'Reconnecting'}
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0F1E36] dark:hover:text-white"
            aria-label="Toggle color theme"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light' : 'Dark'}</span>
          </button>
        </div>

        <div className="px-1 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <p className="text-sm font-medium text-[#0F1E36] dark:text-slate-100 truncate">
            {profile?.name || user?.displayName || 'Account'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {user?.email || ''}
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9FC] dark:bg-[#080F1E] text-[#0F1E36] dark:text-[#E8EEF8]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white dark:bg-[#0F1A2E] border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#0F1A2E] h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {!online && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 px-6 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2 no-print">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Connection interrupted. Live updates will resume automatically when your internet reconnects. Queue actions are paused to prevent stale writes.
            </span>
          </div>
        )}

        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0F1A2E]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[#0F1E36] dark:text-white truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {actions}
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label="Open notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2563EB] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <NotificationDrawer
        open={notifOpen}
        notifications={notifications}
        onClose={() => setNotifOpen(false)}
      />
    </div>
  );
}
