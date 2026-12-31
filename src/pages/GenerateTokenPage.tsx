import { useState } from 'react';
import { CheckCircle2, QrCode, Ticket } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { TokenReceiptModal } from '../components/TokenReceiptModal';
import { useApp } from '../context/AppContext';
import { calculateQueueMetrics, generateTokenAtomic } from '../lib/queueEngine';
import { DEPARTMENT_IMAGES } from '../lib/demoSeed';
import type { TokenRecord } from '../types/queue';

export function GenerateTokenPage() {
  const {
    user,
    profile,
    activeCentre,
    services,
    queueBoard,
    myTokens,
    selectedServiceId,
    setSelectedServiceId,
    online,
    navigate,
    showToast,
  } = useApp();

  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdToken, setCreatedToken] = useState<{
    tokenId: string;
    tokenNumber: string;
    serviceName: string;
    peopleAhead: number;
    estimatedMinutes: number;
  } | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const selectedService = services.find((s) => s.serviceId === selectedServiceId) || services[0];
  const metrics = calculateQueueMetrics(queueBoard, selectedService);

  const fullCreatedRecord: TokenRecord | null = createdToken
    ? myTokens.find((t) => t.tokenId === createdToken.tokenId) || null
    : null;

  const handleGenerate = async () => {
    if (!user || !selectedService) return;
    setSubmitting(true);
    try {
      const result = await generateTokenAtomic({
        visitorId: user.uid,
        visitorName: profile?.name || user.displayName || 'Visitor',
        service: selectedService,
        type: 'walk-in',
        notes,
      });
      const freshMetrics = calculateQueueMetrics(queueBoard, selectedService, result.seqNumber);
      setCreatedToken({
        tokenId: result.tokenId,
        tokenNumber: result.tokenNumber,
        serviceName: selectedService.name,
        peopleAhead: freshMetrics.peopleAhead,
        estimatedMinutes: freshMetrics.estimatedMinutes,
      });
      setNotes('');
      showToast(`Token ${result.tokenNumber} issued successfully.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not generate token.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell
      mode="visitor"
      title="Generate Walk-In Token"
      subtitle="Atomic sequence numbering guarantees unique digital tokens with zero duplicates"
    >
      {createdToken ? (
        <div className="max-w-xl mx-auto bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto mb-3" />
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Token Issued · {createdToken.serviceName}
          </p>
          <p className="mt-2 font-mono text-6xl font-semibold tracking-tight tabular-nums text-[#0F1E36] dark:text-white">
            {createdToken.tokenNumber}
          </p>
          <div className="mt-6 grid grid-cols-2 gap-4 py-4 border-y border-slate-200 dark:border-slate-800 text-sm">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">People Ahead</p>
              <p className="font-mono text-xl font-semibold tabular-nums mt-0.5">
                {createdToken.peopleAhead}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Wait</p>
              <p className="font-mono text-xl font-semibold tabular-nums mt-0.5">
                ~{createdToken.estimatedMinutes} min
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Estimated waiting time updates automatically as staff completes or skips tokens.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('live-tracking')}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              Track Live Position
            </button>
            <button
              type="button"
              onClick={() => setReceiptOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-[#0F1E36] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <QrCode className="w-4 h-4" />
              QR Receipt
            </button>
            <button
              type="button"
              onClick={() => setCreatedToken(null)}
              className="px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:underline whitespace-nowrap"
            >
              Issue another
            </button>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
              1. Select a Department at {activeCentre?.centreName || 'CityCare Service Centre'}
            </h2>
            {services.length === 0 ? (
              <div className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-600 dark:text-slate-400">
                No departments available yet. Ask an administrator to initialize demo data in Staff Settings.
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-4">
                {services.map((svc) => {
                  const active = svc.serviceId === selectedService?.serviceId;
                  const m = calculateQueueMetrics(queueBoard, svc);
                  return (
                    <button
                      key={svc.serviceId}
                      type="button"
                      onClick={() => setSelectedServiceId(svc.serviceId)}
                      className={`text-left rounded-xl overflow-hidden border transition-colors bg-white dark:bg-[#0F1A2E] ${
                        active
                          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={svc.imageUrl || DEPARTMENT_IMAGES.consultation}
                          alt={svc.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Prefix {svc.prefix} · {m.waitingList.length} waiting
                        </p>
                        <p className="text-sm font-semibold text-[#0F1E36] dark:text-white mt-0.5">
                          {svc.name}
                        </p>
                        <p className="text-xs font-mono text-[#2563EB] dark:text-blue-400 mt-2 tabular-nums">
                          Est. ~{m.estimatedMinutes} min
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="pt-4">
              <label className="block text-sm font-semibold text-[#0F1E36] dark:text-white mb-2">
                2. Optional Note for Counter Staff
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reason for visit or accessibility request (optional, max 300 characters)"
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1A2E] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <aside className="lg:col-span-4 bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
              Queue Summary
            </h2>
            {selectedService ? (
              <>
                <div className="space-y-3 text-sm border-b border-slate-200 dark:border-slate-800 pb-5">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Department</span>
                    <span className="font-medium text-right">{selectedService.name}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Currently Serving</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {metrics.currentlyServing?.tokenNumber || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">People Waiting</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {metrics.waitingList.length}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Avg. Service Time</span>
                    <span className="font-mono tabular-nums">~{metrics.avgServiceMin} min</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Estimated Wait</span>
                    <span className="font-mono font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums">
                      ~{metrics.estimatedMinutes} min
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Wait time is an estimate ({metrics.waitingList.length} ahead × {metrics.avgServiceMin} min rolling average), not a guaranteed duration.
                </p>
                <button
                  type="button"
                  disabled={submitting || !online}
                  onClick={handleGenerate}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <Ticket className="w-4 h-4" />
                  {submitting ? 'Generating Token...' : 'Generate Walk-In Token'}
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-500">Select a department to view current wait time.</p>
            )}
          </aside>
        </div>
      )}

      <TokenReceiptModal
        token={receiptOpen ? fullCreatedRecord : null}
        centre={activeCentre}
        peopleAhead={createdToken?.peopleAhead || 0}
        estimatedMinutes={createdToken?.estimatedMinutes || 0}
        onClose={() => setReceiptOpen(false)}
      />
    </WorkspaceShell>
  );
}
