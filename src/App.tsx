import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DisplayScreenPage } from './pages/DisplayScreenPage';
import { VisitorDashboard } from './pages/VisitorDashboard';
import { GenerateTokenPage } from './pages/GenerateTokenPage';
import { BookAppointmentPage } from './pages/BookAppointmentPage';
import { LiveTrackingPage } from './pages/LiveTrackingPage';
import { HistoryPage } from './pages/HistoryPage';
import { StaffDashboard } from './pages/StaffDashboard';
import { QueueManagementPage } from './pages/QueueManagementPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';

function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 no-print">
      {toasts.map((t) => {
        const Icon =
          t.variant === 'success'
            ? CheckCircle2
            : t.variant === 'error'
              ? AlertCircle
              : Info;
        const borderClass =
          t.variant === 'success'
            ? 'border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
            : t.variant === 'error'
              ? 'border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
              : 'border-slate-200 dark:border-slate-700 text-[#0F1E36] dark:text-slate-100';

        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-2.5 p-3.5 rounded-lg bg-white dark:bg-[#0F1A2E] border shadow-lg text-xs ${borderClass}`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1 leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="opacity-60 hover:opacity-100 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function StaffGuard({ children }: { children: React.ReactNode }) {
  const { user, isStaff, navigate } = useApp();
  if (!user) return <AuthPage mode="staff-login" />;
  if (!isStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9FC] dark:bg-[#080F1E] px-6">
        <div className="max-w-md w-full bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <ShieldAlert className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-[#0F1E36] dark:text-white">
            Staff access required
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Your account ({user.email}) is signed in as a visitor. Only authorized staff or administrator accounts can access queue management controls.
          </p>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-3 break-all">
            UID: {user.uid}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('visitor-dashboard')}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap"
            >
              Visitor Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Home
            </button>
          </div>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

function AppRouter() {
  const { route, authReady, user } = useApp();

  if (route === 'display') return <DisplayScreenPage />;
  if (route === 'landing') return <LandingPage />;

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9FC] dark:bg-[#080F1E]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#0F1E36] dark:border-[#2563EB] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading QueueEase...</p>
        </div>
      </div>
    );
  }

  switch (route) {
    case 'login':
      return <AuthPage mode="login" />;
    case 'register':
      return <AuthPage mode="register" />;
    case 'staff-login':
      return <AuthPage mode="staff-login" />;
    case 'visitor-dashboard':
      return user ? <VisitorDashboard /> : <AuthPage mode="login" />;
    case 'generate-token':
      return user ? <GenerateTokenPage /> : <AuthPage mode="login" />;
    case 'book-appointment':
      return user ? <BookAppointmentPage /> : <AuthPage mode="login" />;
    case 'live-tracking':
      return user ? <LiveTrackingPage /> : <AuthPage mode="login" />;
    case 'history':
      return user ? <HistoryPage /> : <AuthPage mode="login" />;
    case 'staff-dashboard':
      return (
        <StaffGuard>
          <StaffDashboard />
        </StaffGuard>
      );
    case 'queue-management':
      return (
        <StaffGuard>
          <QueueManagementPage />
        </StaffGuard>
      );
    case 'analytics':
      return (
        <StaffGuard>
          <AnalyticsPage />
        </StaffGuard>
      );
    case 'settings':
      return (
        <StaffGuard>
          <AdminSettingsPage />
        </StaffGuard>
      );
    default:
      return <LandingPage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
        <ToastContainer />
      </AppProvider>
    </ErrorBoundary>
  );
}
