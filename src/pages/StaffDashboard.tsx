import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Database,
  ListChecks,
  Play,
  Plus,
  UserCheck,
} from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { AppointmentStatusText, TokenStatusText } from '../components/StatusLabel';
import { useApp } from '../context/AppContext';
import {
  callNextTokenAction,
  formatDateKey,
  generateTokenAtomic,
} from '../lib/queueEngine';
import { seedDemoEnvironment } from '../lib/demoSeed';

export function StaffDashboard() {
  const {
    user,
    isAdmin,
    activeCentre,
    services,
    allTokens,
    allAppointments,
    online,
    navigate,
    showToast,
  } = useApp();

  const todayKey = formatDateKey();
  const [seeding, setSeeding] = useState(false);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInServiceId, setWalkInServiceId] = useState('');
  const [creatingWalkIn, setCreatingWalkIn] = useState(false);
  const [callingSvcId, setCallingSvcId] = useState<string | null>(null);

  const todayTokens = allTokens.filter((t) => t.dateKey === todayKey);
  const servingTokens = todayTokens.filter((t) => t.status === 'serving');
  const waitingTokens = todayTokens.filter((t) => t.status === 'waiting');
  const completedTokens = todayTokens.filter((t) => t.status === 'completed');
  const cancelledTokens = todayTokens.filter((t) => t.status === 'cancelled');
  const todayAppointments = allAppointments.filter((a) => a.appointmentDate === todayKey);

  const handleSeed = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedDemoEnvironment(user.uid);
      showToast('CityCare Service Centre and 15 demo tokens initialized.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to seed demo data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleCallNext = async (serviceId: string) => {
    setCallingSvcId(serviceId);
    try {
      const next = await callNextTokenAction({
        serviceId,
        counterNumber: 1,
        tokens: allTokens,
      });
      if (next) {
        showToast(`Called ${next.tokenNumber} (${next.visitorName}) to Counter 1.`, 'success');
      } else {
        showToast('No waiting tokens in this department.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to call next token.', 'error');
    } finally {
      setCallingSvcId(null);
    }
  };

  const handleCreateWalkIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !walkInName.trim()) return;
    const svc = services.find((s) => s.serviceId === (walkInServiceId || services[0]?.serviceId));
    if (!svc) return;
    setCreatingWalkIn(true);
    try {
      const res = await generateTokenAtomic({
        visitorId: user.uid,
        visitorName: walkInName.trim(),
        service: svc,
        type: 'walk-in',
        isStaffWalkIn: true,
      });
      showToast(`Walk-in token ${res.tokenNumber} issued for ${walkInName.trim()}.`, 'success');
      setWalkInName('');
      setWalkInOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create walk-in token.', 'error');
    } finally {
      setCreatingWalkIn(false);
    }
  };

  return (
    <WorkspaceShell
      mode="staff"
      title="Staff Dashboard"
      subtitle={
        activeCentre
          ? `${activeCentre.centreName} · Live overview for ${todayKey}`
          : 'Live Queue & Appointment Console'
      }
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!online || services.length === 0}
            onClick={() => setWalkInOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            Desk Walk-In
          </button>
          <button
            type="button"
            onClick={() => navigate('queue-management')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <ListChecks className="w-4 h-4" />
            Queue Console
          </button>
        </div>
      }
    >
      <div className="space-y-8">
        {/* Setup prompt if no centre configured */}
        {!activeCentre && (
          <section className="bg-[#E8F0FE] dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-[#2563EB]" />
                Initialize CityCare Service Centre
              </h2>
              <p className="text-sm text-slate-700 dark:text-blue-200/80 mt-1">
                Seed CityCare Service Centre, 3 departments, 15 sample tokens, upcoming appointments, and 7-day analytics data in one click.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                disabled={seeding || !online}
                onClick={handleSeed}
                className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {seeding ? 'Initializing...' : 'Initialize Demo Data'}
              </button>
            )}
          </section>
        )}

        {/* Inline Staff Walk-In Generator */}
        {walkInOpen && (
          <form
            onSubmit={handleCreateWalkIn}
            className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 grid sm:grid-cols-12 gap-4 items-end"
          >
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Visitor Name
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                placeholder="Walk-in visitor name"
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Department
              </label>
              <select
                value={walkInServiceId || services[0]?.serviceId || ''}
                onChange={(e) => setWalkInServiceId(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {services.map((s) => (
                  <option key={s.serviceId} value={s.serviceId}>
                    {s.name} ({s.prefix})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3 flex gap-2">
              <button
                type="submit"
                disabled={creatingWalkIn || !online}
                className="flex-1 py-2 px-4 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap disabled:opacity-60"
              >
                {creatingWalkIn ? 'Issuing...' : 'Issue Token'}
              </button>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="py-2 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </form>
        )}

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1A2E] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Serving Now</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#2563EB] dark:text-blue-400">
              {servingTokens.length}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Waiting</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {waitingTokens.length}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Completed Today</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {completedTokens.length}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Appointments Today</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {todayAppointments.length}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Cancelled</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-500">
              {cancelledTokens.length}
            </p>
          </div>
        </div>

        {/* Live Department Lanes */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-[#0F1E36] dark:text-white">
              Department Counters
            </h2>
            <button
              type="button"
              onClick={() => navigate('queue-management')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Full queue controls
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {services.map((svc) => {
              const svcServing = servingTokens.find((t) => t.serviceId === svc.serviceId);
              const svcWaiting = waitingTokens
                .filter((t) => t.serviceId === svc.serviceId)
                .sort((a, b) => a.seqNumber - b.seqNumber);
              return (
                <div
                  key={svc.serviceId}
                  className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Prefix {svc.prefix} · {svc.counters} counters · {svcWaiting.length} waiting
                  </p>
                  <h3 className="text-base font-semibold text-[#0F1E36] dark:text-white mt-0.5">
                    {svc.name}
                  </h3>

                  <div className="my-5 py-4 border-y border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Currently Serving</p>
                    <p className="font-mono text-3xl font-semibold tabular-nums mt-0.5 text-[#0F1E36] dark:text-white">
                      {svcServing?.tokenNumber || 'Idle'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                      {svcServing ? svcServing.visitorName : 'Ready to call next token'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={callingSvcId === svc.serviceId || svcWaiting.length === 0 || !online}
                    onClick={() => handleCallNext(svc.serviceId)}
                    className="mt-auto inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {callingSvcId === svc.serviceId
                      ? 'Calling...'
                      : svcWaiting.length > 0
                        ? `CALL NEXT (${svcWaiting[0].tokenNumber})`
                        : 'NO WAITING TOKENS'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Two-column Today's Appointments & Recent Tokens */}
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#2563EB]" />
                Today’s Appointments
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">{todayAppointments.length}</span>
            </div>
            {todayAppointments.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No appointments scheduled for today.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {todayAppointments.slice(0, 6).map((apt) => (
                  <div key={apt.appointmentId} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F1E36] dark:text-slate-100 truncate">
                        {apt.visitorName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {apt.serviceName} · {apt.appointmentTime}
                        {apt.tokenNumber ? ` · ${apt.tokenNumber}` : ''}
                      </p>
                    </div>
                    <AppointmentStatusText status={apt.status} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
                Latest Generated Tokens
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">{todayTokens.length} today</span>
            </div>
            {todayTokens.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No tokens generated today yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {todayTokens.slice(0, 6).map((t) => (
                  <div key={t.tokenId} className="px-6 py-3.5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-sm font-semibold tabular-nums">
                        {t.tokenNumber}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-slate-800 dark:text-slate-200 truncate">
                          {t.visitorName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {t.serviceName} · {t.type}
                          {t.isDemo ? ' · Demo' : ''}
                        </p>
                      </div>
                    </div>
                    <TokenStatusText status={t.status} />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </WorkspaceShell>
  );
}
