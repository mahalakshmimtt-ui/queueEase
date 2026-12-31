import { useMemo, useState } from 'react';
import { QrCode, XCircle } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { TokenStatusText } from '../components/StatusLabel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TokenReceiptModal } from '../components/TokenReceiptModal';
import { useApp } from '../context/AppContext';
import {
  calculateQueueMetrics,
  cancelTokenAtomic,
  formatDateKey,
} from '../lib/queueEngine';
import type { TokenRecord } from '../types/queue';

export function LiveTrackingPage() {
  const { activeCentre, services, queueBoard, myTokens, online, showToast } = useApp();
  const todayKey = formatDateKey();
  const [filterService, setFilterService] = useState<string>('all');
  const [receiptToken, setReceiptToken] = useState<TokenRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<TokenRecord | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const myActiveTokens = useMemo(
    () =>
      myTokens.filter(
        (t) =>
          t.dateKey === todayKey &&
          (t.status === 'serving' || t.status === 'waiting' || t.status === 'paused'),
      ),
    [myTokens, todayKey],
  );

  const primaryToken = myActiveTokens[0] || null;
  const primaryService = services.find((s) => s.serviceId === primaryToken?.serviceId);
  const primaryMetrics = useMemo(
    () =>
      primaryToken
        ? calculateQueueMetrics(queueBoard, primaryService, primaryToken.seqNumber)
        : null,
    [queueBoard, primaryService, primaryToken],
  );

  const filteredBoard = useMemo(() => {
    const active = queueBoard.filter(
      (q) => q.status === 'serving' || q.status === 'waiting' || q.status === 'paused',
    );
    if (filterService === 'all') return active;
    return active.filter((q) => q.serviceId === filterService);
  }, [queueBoard, filterService]);

  const handleCancel = async () => {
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

  const myTokenIdSet = useMemo(() => new Set(myTokens.map((t) => t.tokenId)), [myTokens]);

  return (
    <WorkspaceShell
      mode="visitor"
      title="Live Queue Tracking"
      subtitle="Updates automatically as counters call, skip, or complete tokens"
    >
      <div className="space-y-6">
        {primaryToken && primaryMetrics && (
          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div>
                <p className="text-xs text-[#2563EB] dark:text-blue-400 font-medium mb-1">
                  Your Live Position · {primaryToken.serviceName}
                </p>
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-4xl sm:text-5xl font-semibold tabular-nums">
                    {primaryToken.tokenNumber}
                  </span>
                  <TokenStatusText status={primaryToken.status} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-6 sm:gap-10">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Currently Serving</p>
                  <p className="font-mono text-2xl font-semibold tabular-nums mt-0.5">
                    {primaryMetrics.currentlyServing?.tokenNumber || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">People Ahead</p>
                  <p className="font-mono text-2xl font-semibold tabular-nums mt-0.5">
                    {primaryToken.status === 'serving' ? 0 : primaryMetrics.peopleAhead}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Wait</p>
                  <p className="font-mono text-2xl font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums mt-0.5">
                    {primaryToken.status === 'serving'
                      ? 'Now'
                      : `~${primaryMetrics.estimatedMinutes} min`}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Formula: {primaryMetrics.peopleAhead} ahead × {primaryMetrics.avgServiceMin} min avg service time (estimate, not guaranteed).
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setReceiptToken(primaryToken)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  QR Pass
                </button>
                {(primaryToken.status === 'waiting' || primaryToken.status === 'paused') && (
                  <button
                    type="button"
                    disabled={!online}
                    onClick={() => setCancelTarget(primaryToken)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Filter Segmented Control */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setFilterService('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterService === 'all'
                ? 'bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#0F1E36] dark:hover:text-white'
            }`}
          >
            All Departments
          </button>
          {services.map((svc) => (
            <button
              key={svc.serviceId}
              type="button"
              onClick={() => setFilterService(svc.serviceId)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterService === svc.serviceId
                  ? 'bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0F1E36] dark:hover:text-white'
              }`}
            >
              {svc.name}
            </button>
          ))}
        </div>

        {/* Live PII-Free Board */}
        <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
              Active Queue Board
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {filteredBoard.length} active tokens · PII-protected view
            </span>
          </div>
          {filteredBoard.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No active tokens in this queue right now.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F9FC] dark:bg-[#0B1426] text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-left font-medium px-6 py-3">Token</th>
                    <th className="text-left font-medium px-6 py-3">Department</th>
                    <th className="text-left font-medium px-6 py-3">Type</th>
                    <th className="text-left font-medium px-6 py-3">Status</th>
                    <th className="text-right font-medium px-6 py-3">Counter</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredBoard.map((item) => {
                    const isMine = myTokenIdSet.has(item.tokenId);
                    return (
                      <tr
                        key={item.tokenId}
                        className={
                          isMine
                            ? 'bg-[#E8F0FE]/60 dark:bg-blue-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }
                      >
                        <td className="px-6 py-3 font-mono font-semibold tabular-nums">
                          {item.tokenNumber}
                          {isMine && (
                            <span className="ml-2 text-[11px] font-sans font-medium text-[#2563EB] dark:text-blue-400">
                              You
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3 text-slate-700 dark:text-slate-300">
                          {item.serviceName}
                        </td>
                        <td className="px-6 py-3 capitalize text-slate-500 dark:text-slate-400">
                          {item.type}
                        </td>
                        <td className="px-6 py-3">
                          <TokenStatusText status={item.status} />
                        </td>
                        <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {item.counterNumber ? `Counter ${item.counterNumber}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <TokenReceiptModal
        token={receiptToken}
        centre={activeCentre}
        peopleAhead={primaryMetrics?.peopleAhead || 0}
        estimatedMinutes={primaryMetrics?.estimatedMinutes || 0}
        onClose={() => setReceiptToken(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel token?"
        description={`Cancel token ${cancelTarget?.tokenNumber}? Your queue spot will be released immediately.`}
        confirmLabel="Cancel Token"
        variant="danger"
        loading={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </WorkspaceShell>
  );
}
