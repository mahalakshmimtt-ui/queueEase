import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  Clock,
  MapPin,
  QrCode,
  Ticket,
  XCircle,
} from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { TokenStatusText } from '../components/StatusLabel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TokenReceiptModal } from '../components/TokenReceiptModal';
import { useApp } from '../context/AppContext';
import {
  calculateQueueMetrics,
  cancelTokenAtomic,
  formatDateKey,
  formatTimestampTime,
} from '../lib/queueEngine';
import { DEPARTMENT_IMAGES } from '../lib/demoSeed';
import type { TokenRecord } from '../types/queue';

export function VisitorDashboard() {
  const {
    navigate,
    profile,
    activeCentre,
    services,
    queueBoard,
    myTokens,
    myAppointments,
    unreadCount,
    online,
    setSelectedServiceId,
    showToast,
  } = useApp();

  const todayKey = formatDateKey();
  const [receiptToken, setReceiptToken] = useState<TokenRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<TokenRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const activeToken = useMemo(() => {
    return (
      myTokens.find(
        (t) =>
          t.dateKey === todayKey &&
          (t.status === 'serving' || t.status === 'waiting' || t.status === 'paused'),
      ) || null
    );
  }, [myTokens, todayKey]);

  const activeService = useMemo(
    () => services.find((s) => s.serviceId === activeToken?.serviceId),
    [services, activeToken],
  );

  const liveMetrics = useMemo(() => {
    if (!activeToken) return null;
    return calculateQueueMetrics(queueBoard, activeService, activeToken.seqNumber);
  }, [queueBoard, activeService, activeToken]);

  const progressPercent = useMemo(() => {
    if (!activeToken || !liveMetrics) return 0;
    if (activeToken.status === 'serving') return 100;
    if (activeToken.status === 'completed') return 100;
    const totalAhead = liveMetrics.peopleAhead;
    const denom = Math.max(totalAhead + 1, activeToken.queuePosition + 1, 5);
    return Math.max(8, Math.min(95, Math.round(((denom - totalAhead) / denom) * 100)));
  }, [activeToken, liveMetrics]);

  const upcomingAppointments = myAppointments
    .filter((a) => a.status === 'confirmed' || a.status === 'checked-in')
    .slice(0, 3);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelTokenAtomic(cancelTarget);
      showToast(`Token ${cancelTarget.tokenNumber} cancelled.`, 'info');
      setCancelTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel token.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <WorkspaceShell
      mode="visitor"
      title={`Welcome, ${profile?.name?.split(' ')[0] || 'Visitor'}`}
      subtitle={activeCentre ? `${activeCentre.centreName} · ${activeCentre.operatingHours}` : 'QueueEase Visitor Portal'}
      actions={
        <button
          type="button"
          onClick={() => navigate('generate-token')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
        >
          <Ticket className="w-4 h-4" />
          New Token
        </button>
      }
    >
      <div className="space-y-8">
        {/* Prominent Active Token Banner */}
        {activeToken && liveMetrics ? (
          <section className="bg-[#0F1E36] text-white rounded-xl p-6 sm:p-8">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
              <div>
                <p className="text-xs text-blue-200 mb-2">
                  Active Token · {activeToken.serviceName} ·{' '}
                  {activeToken.type === 'appointment' ? 'Appointment' : 'Walk-In'}
                </p>
                <div className="flex flex-wrap items-baseline gap-4">
                  <p className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums">
                    {activeToken.tokenNumber}
                  </p>
                  <div className="text-blue-100">
                    <span className="inline-block px-2.5 py-1 rounded bg-white/10 text-xs font-medium">
                      {activeToken.status === 'serving'
                        ? `Now Serving · Counter ${activeToken.counterNumber || 1}`
                        : activeToken.status === 'paused'
                          ? 'Paused by Staff'
                          : 'Waiting in Queue'}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-blue-100/90">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    {activeCentre?.centreName || 'CityCare Service Centre'}
                  </span>
                  {activeToken.appointmentTime && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Slot: {activeToken.appointmentTime}
                    </span>
                  )}
                  <span>Issued at {formatTimestampTime(activeToken.createdAt)}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 sm:gap-8 lg:text-right border-t lg:border-t-0 pt-5 lg:pt-0 border-white/15">
                <div>
                  <p className="text-[11px] text-blue-200">Currently Serving</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                    {liveMetrics.currentlyServing?.tokenNumber || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-blue-200">People Ahead</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                    {activeToken.status === 'serving' ? 0 : liveMetrics.peopleAhead}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-blue-200">Estimated Wait</p>
                  <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
                    {activeToken.status === 'serving'
                      ? 'Now'
                      : `~${liveMetrics.estimatedMinutes} min`}
                  </p>
                </div>
              </div>
            </div>

            {/* Live Progress Indicator */}
            <div className="mt-7 pt-6 border-t border-white/15">
              <div className="flex items-center justify-between text-xs text-blue-200 mb-2">
                <span>
                  {activeToken.status === 'serving'
                    ? 'It is your turn. Please proceed to the counter.'
                    : `Live queue progress · Estimate based on ~${liveMetrics.avgServiceMin} min avg service time`}
                </span>
                <span className="font-mono tabular-nums">{progressPercent}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#3B82F6] transition-transform duration-500 origin-left"
                  style={{ transform: `scaleX(${progressPercent / 100})` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-blue-200/75">
                Waiting time is an estimate based on recently completed tokens, not a guaranteed time.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setReceiptToken(activeToken)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-white text-[#0F1E36] hover:bg-blue-50 transition-colors whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4" />
                  QR Pass & Receipt
                </button>
                <button
                  type="button"
                  onClick={() => navigate('live-tracking')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-white/25 text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  View Live Queue
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                {(activeToken.status === 'waiting' || activeToken.status === 'paused') && (
                  <button
                    type="button"
                    disabled={!online}
                    onClick={() => setCancelTarget(activeToken)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-red-300/40 text-red-100 hover:bg-red-500/20 transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel Token
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400 mb-1.5">
                No Active Token
              </p>
              <h2 className="text-xl font-semibold text-[#0F1E36] dark:text-white">
                Ready to skip the waiting line today?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-xl">
                Generate an instant walk-in token or reserve an appointment time slot at{' '}
                {activeCentre?.centreName || 'CityCare Service Centre'}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => navigate('generate-token')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                <Ticket className="w-4 h-4" />
                Generate Walk-In Token
              </button>
              <button
                type="button"
                onClick={() => navigate('book-appointment')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-[#0F1E36] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4" />
                Book Appointment
              </button>
            </div>
          </section>
        )}

        {/* Quick Metrics Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1A2E] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Your Total Tokens</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{myTokens.length}</p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Upcoming Appointments</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{upcomingAppointments.length}</p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Unread Alerts</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{unreadCount}</p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Centre Waiting Total</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {queueBoard.filter((q) => q.status === 'waiting').length}
            </p>
          </div>
        </div>

        {/* Service Centres / Departments */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-[#0F1E36] dark:text-white">
                {activeCentre?.centreName || 'CityCare Service Centre'} Departments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeCentre?.address || 'Setup pending — ask staff to initialize demo data in Settings.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('live-tracking')}
              className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Live queue board
            </button>
          </div>

          {services.length === 0 ? (
            <div className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No service departments are configured yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                An administrator can initialize CityCare Service Centre and demo queues from Staff Settings.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-5">
              {services.map((svc) => {
                const metrics = calculateQueueMetrics(queueBoard, svc);
                return (
                  <div
                    key={svc.serviceId}
                    className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <img
                        src={svc.imageUrl || DEPARTMENT_IMAGES.consultation}
                        alt={svc.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Prefix {svc.prefix} · {svc.counters} counters · ~{metrics.avgServiceMin} min avg
                      </p>
                      <h3 className="text-base font-semibold text-[#0F1E36] dark:text-white mt-1">
                        {svc.name}
                      </h3>
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        <span>Serving: {metrics.currentlyServing?.tokenNumber || '—'}</span>
                        <span>{metrics.waitingList.length} waiting</span>
                      </div>
                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedServiceId(svc.serviceId);
                            navigate('generate-token');
                          }}
                          className="flex-1 py-2 px-3 text-xs font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                        >
                          Walk-In Token
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedServiceId(svc.serviceId);
                            navigate('book-appointment');
                          }}
                          className="flex-1 py-2 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-[#0F1E36] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          Book Slot
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Tokens Snapshot */}
        {myTokens.length > 0 && (
          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
                Recent Tokens
              </h2>
              <button
                type="button"
                onClick={() => navigate('history')}
                className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                View full history
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F9FC] dark:bg-[#0B1426] text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-left font-medium px-6 py-3">Token</th>
                    <th className="text-left font-medium px-6 py-3">Department</th>
                    <th className="text-left font-medium px-6 py-3">Type</th>
                    <th className="text-left font-medium px-6 py-3">Status</th>
                    <th className="text-right font-medium px-6 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {myTokens.slice(0, 5).map((t) => (
                    <tr key={t.tokenId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-mono font-semibold tabular-nums">
                        {t.tokenNumber}
                      </td>
                      <td className="px-6 py-3 text-slate-700 dark:text-slate-300">
                        {t.serviceName}
                      </td>
                      <td className="px-6 py-3 capitalize text-slate-500 dark:text-slate-400">
                        {t.type}
                      </td>
                      <td className="px-6 py-3">
                        <TokenStatusText status={t.status} />
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {t.dateKey}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      <TokenReceiptModal
        token={receiptToken}
        centre={activeCentre}
        peopleAhead={receiptToken && liveMetrics ? liveMetrics.peopleAhead : 0}
        estimatedMinutes={receiptToken && liveMetrics ? liveMetrics.estimatedMinutes : 0}
        onClose={() => setReceiptToken(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel active token?"
        description={`Are you sure you want to cancel token ${cancelTarget?.tokenNumber}? This removes your place from the live queue and cannot be undone.`}
        confirmLabel="Cancel Token"
        variant="danger"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </WorkspaceShell>
  );
}
