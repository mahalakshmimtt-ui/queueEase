import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  PauseCircle,
  Play,
  RotateCcw,
  Search,
  SkipForward,
} from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { TokenStatusText } from '../components/StatusLabel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useApp } from '../context/AppContext';
import {
  callNextTokenAction,
  formatDateKey,
  formatTimestampTime,
  updateTokenStatusStaff,
} from '../lib/queueEngine';
import type { TokenRecord, TokenStatus } from '../types/queue';

type PendingAction =
  | { type: 'call-next' }
  | { type: 'status'; token: TokenRecord; nextStatus: TokenStatus; label: string; description: string; danger?: boolean };

const STATUS_FILTERS: Array<{ value: 'all' | TokenStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'serving', label: 'Serving' },
  { value: 'paused', label: 'Paused' },
  { value: 'skipped', label: 'Skipped' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function QueueManagementPage() {
  const { services, allTokens, selectedServiceId, setSelectedServiceId, online, showToast } = useApp();
  const todayKey = formatDateKey();

  const [counterNumber, setCounterNumber] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | TokenStatus>('all');
  const [search, setSearch] = useState('');
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);

  const activeService = services.find((s) => s.serviceId === selectedServiceId) || services[0];

  const todayServiceTokens = useMemo(() => {
    const base = allTokens.filter((t) => t.dateKey === todayKey);
    if (!activeService) return base;
    return base.filter((t) => t.serviceId === activeService.serviceId);
  }, [allTokens, todayKey, activeService]);

  const currentServing = useMemo(
    () =>
      todayServiceTokens.find((t) => t.status === 'serving' && (t.counterNumber || 1) === counterNumber) ||
      todayServiceTokens.find((t) => t.status === 'serving') ||
      null,
    [todayServiceTokens, counterNumber],
  );

  const nextWaiting = useMemo(
    () =>
      todayServiceTokens
        .filter((t) => t.status === 'waiting')
        .sort((a, b) => a.seqNumber - b.seqNumber)[0] || null,
    [todayServiceTokens],
  );

  const lastRecallable = useMemo(
    () =>
      todayServiceTokens
        .filter((t) => t.status === 'skipped' || t.status === 'paused')
        .sort((a, b) => b.seqNumber - a.seqNumber)[0] || null,
    [todayServiceTokens],
  );

  const filteredTokens = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todayServiceTokens.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.tokenNumber.toLowerCase().includes(q) ||
        t.visitorName.toLowerCase().includes(q) ||
        t.serviceName.toLowerCase().includes(q)
      );
    });
  }, [todayServiceTokens, statusFilter, search]);

  const executePending = async () => {
    if (!pendingAction) return;
    setBusy(true);
    try {
      if (pendingAction.type === 'call-next') {
        if (!activeService) return;
        const called = await callNextTokenAction({
          serviceId: activeService.serviceId,
          counterNumber,
          tokens: allTokens,
        });
        if (called) {
          showToast(`Called ${called.tokenNumber} to Counter ${counterNumber}.`, 'success');
        } else {
          showToast('No waiting tokens in this queue.', 'info');
        }
      } else {
        await updateTokenStatusStaff({
          token: pendingAction.token,
          newStatus: pendingAction.nextStatus,
          counterNumber,
        });
        showToast(
          `Token ${pendingAction.token.tokenNumber} marked as ${pendingAction.nextStatus}.`,
          'success',
        );
      }
      setPendingAction(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Queue action failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkspaceShell
      mode="staff"
      title="Queue Management Console"
      subtitle="Real-time controls synced across all connected visitors and lobby screens"
    >
      <div className="space-y-6">
        {/* Department & Counter selector */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/70 rounded-lg">
            {services.map((svc) => (
              <button
                key={svc.serviceId}
                type="button"
                onClick={() => setSelectedServiceId(svc.serviceId)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  activeService?.serviceId === svc.serviceId
                    ? 'bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {svc.name} ({svc.prefix})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label className="text-slate-500 dark:text-slate-400">Active Counter:</label>
            <select
              value={counterNumber}
              onChange={(e) => setCounterNumber(Number(e.target.value))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] font-mono text-xs"
            >
              {Array.from({ length: activeService?.counters || 2 }, (_, idx) => idx + 1).map((c) => (
                <option key={c} value={c}>
                  Counter {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Large Currently Serving Section */}
        <section className="bg-[#0F1E36] text-white rounded-xl p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <p className="text-xs text-blue-200 mb-1.5">
                Currently Serving · {activeService?.name || 'Department'} · Counter {counterNumber}
              </p>
              <p className="font-mono text-6xl sm:text-7xl font-semibold tracking-tight tabular-nums">
                {currentServing?.tokenNumber || '—'}
              </p>
              <p className="mt-2 text-sm text-blue-100">
                {currentServing
                  ? `${currentServing.visitorName} · ${currentServing.type} · Called at ${formatTimestampTime(currentServing.calledAt)}`
                  : nextWaiting
                    ? `Next waiting: ${nextWaiting.tokenNumber} (${nextWaiting.visitorName})`
                    : 'No tokens currently waiting in this department.'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 shrink-0">
              <button
                type="button"
                disabled={!nextWaiting || !online}
                onClick={() => setPendingAction({ type: 'call-next' })}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white transition-colors disabled:opacity-45 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                CALL NEXT
              </button>
              <button
                type="button"
                disabled={!currentServing || !online}
                onClick={() =>
                  currentServing &&
                  setPendingAction({
                    type: 'status',
                    token: currentServing,
                    nextStatus: 'paused',
                    label: 'Pause Token',
                    description: `Pause token ${currentServing.tokenNumber}? It will remain held until recalled.`,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                PAUSE
              </button>
              <button
                type="button"
                disabled={!currentServing || !online}
                onClick={() =>
                  currentServing &&
                  setPendingAction({
                    type: 'status',
                    token: currentServing,
                    nextStatus: 'skipped',
                    label: 'Skip Token',
                    description: `Mark token ${currentServing.tokenNumber} as skipped? You can recall it later if the visitor arrives.`,
                    danger: true,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold rounded-lg bg-white/10 hover:bg-amber-600/80 text-white border border-white/20 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <SkipForward className="w-3.5 h-3.5" />
                SKIP
              </button>
              <button
                type="button"
                disabled={!currentServing || !online}
                onClick={() =>
                  currentServing &&
                  setPendingAction({
                    type: 'status',
                    token: currentServing,
                    nextStatus: 'completed',
                    label: 'Complete Token',
                    description: `Mark token ${currentServing.tokenNumber} as completed? Service duration will update analytics and wait estimates.`,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                COMPLETE
              </button>
              <button
                type="button"
                disabled={!lastRecallable || !online}
                onClick={() =>
                  lastRecallable &&
                  setPendingAction({
                    type: 'status',
                    token: lastRecallable,
                    nextStatus: 'serving',
                    label: 'Recall Token',
                    description: `Recall ${lastRecallable.tokenNumber} (${lastRecallable.visitorName}) to Counter ${counterNumber}?`,
                  })
                }
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors disabled:opacity-40 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                RECALL
              </button>
            </div>
          </div>
        </section>

        {/* Search & Status Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/70 rounded-lg">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setStatusFilter(f.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === f.value
                    ? 'bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search token # or visitor..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
        </div>

        {/* Tokens Table */}
        <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {filteredTokens.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No tokens match the selected department or status filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F9FC] dark:bg-[#0B1426] text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-left font-medium px-6 py-3">Token</th>
                    <th className="text-left font-medium px-6 py-3">Visitor</th>
                    <th className="text-left font-medium px-6 py-3">Type</th>
                    <th className="text-left font-medium px-6 py-3">Status</th>
                    <th className="text-left font-medium px-6 py-3">Counter</th>
                    <th className="text-right font-medium px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredTokens.map((t) => (
                    <tr key={t.tokenId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-mono font-semibold tabular-nums">
                        {t.tokenNumber}
                        {t.isDemo && (
                          <span className="ml-2 font-sans text-[11px] font-normal text-slate-400">
                            Demo
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-slate-800 dark:text-slate-200">
                        {t.visitorName}
                      </td>
                      <td className="px-6 py-3 capitalize text-slate-500 dark:text-slate-400">
                        {t.type}
                      </td>
                      <td className="px-6 py-3">
                        <TokenStatusText status={t.status} />
                      </td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {t.counterNumber ? `Counter ${t.counterNumber}` : '—'}
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap space-x-2">
                        {t.status === 'waiting' && (
                          <button
                            type="button"
                            disabled={!online}
                            onClick={() =>
                              setPendingAction({
                                type: 'status',
                                token: t,
                                nextStatus: 'serving',
                                label: 'Call Token',
                                description: `Call ${t.tokenNumber} (${t.visitorName}) to Counter ${counterNumber}?`,
                              })
                            }
                            className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline disabled:opacity-50"
                          >
                            Call
                          </button>
                        )}
                        {(t.status === 'serving' || t.status === 'paused') && (
                          <button
                            type="button"
                            disabled={!online}
                            onClick={() =>
                              setPendingAction({
                                type: 'status',
                                token: t,
                                nextStatus: 'completed',
                                label: 'Complete Token',
                                description: `Mark token ${t.tokenNumber} as completed?`,
                              })
                            }
                            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50"
                          >
                            Complete
                          </button>
                        )}
                        {(t.status === 'skipped' || t.status === 'paused') && (
                          <button
                            type="button"
                            disabled={!online}
                            onClick={() =>
                              setPendingAction({
                                type: 'status',
                                token: t,
                                nextStatus: 'serving',
                                label: 'Recall Token',
                                description: `Recall ${t.tokenNumber} to Counter ${counterNumber}?`,
                              })
                            }
                            className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline disabled:opacity-50"
                          >
                            Recall
                          </button>
                        )}
                        {(t.status === 'waiting' || t.status === 'serving') && (
                          <button
                            type="button"
                            disabled={!online}
                            onClick={() =>
                              setPendingAction({
                                type: 'status',
                                token: t,
                                nextStatus: 'skipped',
                                label: 'Skip Token',
                                description: `Skip token ${t.tokenNumber}?`,
                                danger: true,
                              })
                            }
                            className="text-xs font-medium text-orange-700 dark:text-orange-400 hover:underline disabled:opacity-50"
                          >
                            Skip
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === 'call-next'
            ? `Call next token (${nextWaiting?.tokenNumber || ''})?`
            : pendingAction?.label || 'Confirm Action'
        }
        description={
          pendingAction?.type === 'call-next'
            ? `Call ${nextWaiting?.tokenNumber} (${nextWaiting?.visitorName}) to Counter ${counterNumber}? Connected visitors will update immediately.`
            : pendingAction?.description || ''
        }
        confirmLabel={pendingAction?.type === 'call-next' ? 'Call Next' : pendingAction?.label || 'Confirm'}
        variant={pendingAction?.type === 'status' && pendingAction.danger ? 'danger' : 'default'}
        loading={busy}
        onConfirm={executePending}
        onCancel={() => setPendingAction(null)}
      />
    </WorkspaceShell>
  );
}
