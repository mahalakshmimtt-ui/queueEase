import { useMemo, useState } from 'react';
import { QrCode, Search, XCircle } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { AppointmentStatusText, TokenStatusText } from '../components/StatusLabel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TokenReceiptModal } from '../components/TokenReceiptModal';
import { useApp } from '../context/AppContext';
import {
  calculateQueueMetrics,
  cancelAppointment,
  cancelTokenAtomic,
} from '../lib/queueEngine';
import type { AppointmentRecord, TokenRecord } from '../types/queue';

export function HistoryPage() {
  const {
    activeCentre,
    services,
    queueBoard,
    myTokens,
    myAppointments,
    online,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'tokens' | 'appointments'>('tokens');
  const [search, setSearch] = useState('');
  const [receiptToken, setReceiptToken] = useState<TokenRecord | null>(null);
  const [cancelTokenTarget, setCancelTokenTarget] = useState<TokenRecord | null>(null);
  const [cancelApptTarget, setCancelApptTarget] = useState<AppointmentRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredTokens = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return myTokens;
    return myTokens.filter(
      (t) =>
        t.tokenNumber.toLowerCase().includes(q) ||
        t.serviceName.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q),
    );
  }, [myTokens, search]);

  const filteredAppts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return myAppointments;
    return myAppointments.filter(
      (a) =>
        a.serviceName.toLowerCase().includes(q) ||
        (a.tokenNumber || '').toLowerCase().includes(q) ||
        a.status.toLowerCase().includes(q),
    );
  }, [myAppointments, search]);

  const receiptMetrics = useMemo(() => {
    if (!receiptToken) return null;
    const svc = services.find((s) => s.serviceId === receiptToken.serviceId);
    return calculateQueueMetrics(queueBoard, svc, receiptToken.seqNumber);
  }, [receiptToken, services, queueBoard]);

  const confirmCancelToken = async () => {
    if (!cancelTokenTarget) return;
    setBusy(true);
    try {
      await cancelTokenAtomic(cancelTokenTarget);
      showToast(`Token ${cancelTokenTarget.tokenNumber} cancelled.`, 'info');
      setCancelTokenTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel token.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmCancelAppt = async () => {
    if (!cancelApptTarget) return;
    setBusy(true);
    try {
      await cancelAppointment(cancelApptTarget);
      showToast('Appointment cancelled.', 'info');
      setCancelApptTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel appointment.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkspaceShell
      mode="visitor"
      title="Booking History"
      subtitle="Review all digital tokens, scheduled appointments, and printable QR passes"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/70 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setTab('tokens')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'tokens'
                  ? 'bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Tokens ({myTokens.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('appointments')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'appointments'
                  ? 'bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Appointments ({myAppointments.length})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search token or department..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
        </div>

        <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {tab === 'tokens' ? (
            filteredTokens.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No token records match your filter.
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
                      <th className="text-left font-medium px-6 py-3">Date</th>
                      <th className="text-right font-medium px-6 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {filteredTokens.map((t) => (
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
                        <td className="px-6 py-3 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {t.dateKey}
                        </td>
                        <td className="px-6 py-3 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => setReceiptToken(t)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            Receipt
                          </button>
                          {(t.status === 'waiting' || t.status === 'paused') && (
                            <button
                              type="button"
                              disabled={!online}
                              onClick={() => setCancelTokenTarget(t)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredAppts.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No appointment records match your filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F7F9FC] dark:bg-[#0B1426] text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="text-left font-medium px-6 py-3">Department</th>
                    <th className="text-left font-medium px-6 py-3">Date & Time</th>
                    <th className="text-left font-medium px-6 py-3">Token</th>
                    <th className="text-left font-medium px-6 py-3">Status</th>
                    <th className="text-right font-medium px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredAppts.map((a) => (
                    <tr key={a.appointmentId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3 font-medium text-slate-800 dark:text-slate-200">
                        {a.serviceName}
                      </td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {a.appointmentDate} · {a.appointmentTime}
                      </td>
                      <td className="px-6 py-3 font-mono text-xs tabular-nums">
                        {a.tokenNumber || '—'}
                      </td>
                      <td className="px-6 py-3">
                        <AppointmentStatusText status={a.status} />
                      </td>
                      <td className="px-6 py-3 text-right">
                        {a.status === 'confirmed' && (
                          <button
                            type="button"
                            disabled={!online}
                            onClick={() => setCancelApptTarget(a)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancel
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

      <TokenReceiptModal
        token={receiptToken}
        centre={activeCentre}
        peopleAhead={receiptMetrics?.peopleAhead || 0}
        estimatedMinutes={receiptMetrics?.estimatedMinutes || 0}
        onClose={() => setReceiptToken(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTokenTarget)}
        title="Cancel token?"
        description={`Cancel token ${cancelTokenTarget?.tokenNumber}? This action cannot be undone.`}
        confirmLabel="Cancel Token"
        variant="danger"
        loading={busy}
        onConfirm={confirmCancelToken}
        onCancel={() => setCancelTokenTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelApptTarget)}
        title="Cancel appointment?"
        description={`Cancel your ${cancelApptTarget?.serviceName} appointment on ${cancelApptTarget?.appointmentDate} at ${cancelApptTarget?.appointmentTime}?`}
        confirmLabel="Cancel Appointment"
        variant="danger"
        loading={busy}
        onConfirm={confirmCancelAppt}
        onCancel={() => setCancelApptTarget(null)}
      />
    </WorkspaceShell>
  );
}
