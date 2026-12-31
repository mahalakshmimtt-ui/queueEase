import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Sparkles } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { useApp } from '../context/AppContext';
import { downloadCsvReport, formatDateKey } from '../lib/queueEngine';

interface AiSummary {
  headline: string;
  bottlenecks: string[];
  recommendations: string[];
}

const HOUR_LABELS = ['9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm', '8pm'];

export function AnalyticsPage() {
  const { activeCentre, services, allTokens, allAppointments, dailyStats, showToast } = useApp();
  const todayKey = formatDateKey();

  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<AiSummary | null>(null);
  const [aiError, setAiError] = useState('');

  const metrics = useMemo(() => {
    const todayTokens = allTokens.filter((t) => t.dateKey === todayKey);
    const todayAppts = allAppointments.filter((a) => a.appointmentDate === todayKey);
    const completed = todayTokens.filter((t) => t.status === 'completed');
    const cancelled =
      todayTokens.filter((t) => t.status === 'cancelled').length +
      todayAppts.filter((a) => a.status === 'cancelled').length;
    const skipped = todayTokens.filter((t) => t.status === 'skipped').length;
    const noShowPct =
      todayTokens.length > 0 ? Math.round((skipped / todayTokens.length) * 100) : 0;

    const avgServiceMin = (() => {
      const measured = completed.filter((t) => typeof t.serviceDurationMinutes === 'number');
      if (measured.length === 0) return 6;
      return Math.round(
        (measured.reduce((s, t) => s + (t.serviceDurationMinutes || 0), 0) / measured.length) * 10,
      ) / 10;
    })();

    const todayStat = dailyStats.find((s) => s.dateKey === todayKey);
    const hourly = (todayStat?.hourlyCounts || []).slice(0, 12);
    let peakIdx = 0;
    hourly.forEach((val, idx) => {
      if (val > (hourly[peakIdx] || 0)) peakIdx = idx;
    });
    const peakHour = hourly.length > 0 ? HOUR_LABELS[peakIdx] || '11am' : 'N/A';

    const serviceBreakdown = services.map((svc) => {
      const svcTokens = todayTokens.filter((t) => t.serviceId === svc.serviceId);
      const svcCompleted = svcTokens.filter((t) => t.status === 'completed');
      const svcWaiting = svcTokens.filter((t) => t.status === 'waiting');
      const svcAvg =
        svcCompleted.filter((t) => t.serviceDurationMinutes).length > 0
          ? Math.round(
              svcCompleted.reduce((s, t) => s + (t.serviceDurationMinutes || svc.avgDurationMin), 0) /
                svcCompleted.length,
            )
          : svc.avgDurationMin;
      return {
        name: svc.name,
        waiting: svcWaiting.length,
        completed: svcCompleted.length,
        avgServiceMin: svcAvg,
      };
    });

    return {
      totalVisitorsToday: todayTokens.length,
      totalAppointments: todayAppts.length,
      completedTokens: completed.length,
      waitingCount: todayTokens.filter((t) => t.status === 'waiting').length,
      cancelledCount: cancelled,
      avgWaitMin: todayStat?.avgWaitMin || Math.round(avgServiceMin * 2.4),
      avgServiceMin,
      noShowPercent: noShowPct,
      peakHour,
      hourlyData: HOUR_LABELS.map((label, idx) => ({
        hour: label,
        visitors: hourly[idx] ?? 0,
      })),
      serviceBreakdown,
    };
  }, [allTokens, allAppointments, dailyStats, services, todayKey]);

  const handleDownloadCsv = () => {
    const todayTokens = allTokens.filter((t) => t.dateKey === todayKey);
    downloadCsvReport(
      `queueease-daily-report-${todayKey}.csv`,
      ['Token', 'Visitor', 'Department', 'Type', 'Status', 'Counter', 'ServiceMin', 'Date', 'Demo'],
      todayTokens.map((t) => [
        t.tokenNumber,
        t.visitorName,
        t.serviceName,
        t.type,
        t.status,
        t.counterNumber || '',
        t.serviceDurationMinutes || '',
        t.dateKey,
        t.isDemo ? 'yes' : 'no',
      ]),
    );
    showToast('Daily CSV report downloaded.', 'success');
  };

  const handleGenerateAiSummary = async () => {
    setAiError('');
    setAiLoading(true);
    try {
      const res = await fetch('/api/analytics/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          centreName: activeCentre?.centreName || 'CityCare Service Centre',
          ...metrics,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to generate analytics summary.');
      }
      setAiSummary(data.summary);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach analytics service.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <WorkspaceShell
      mode="staff"
      title="Queue Analytics"
      subtitle="Live metrics calculated directly from Firestore token, appointment, and daily trend records"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateAiSummary}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4 text-[#2563EB]" />
            {aiLoading ? 'Analyzing...' : 'AI Brief'}
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      }
    >
      <div className="space-y-8">
        {/* AI Operational Brief */}
        {(aiSummary || aiError) && (
          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            {aiError ? (
              <p className="text-sm text-red-600 dark:text-red-400">{aiError}</p>
            ) : aiSummary ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400 mb-1">
                    AI Operational Summary
                  </p>
                  <p className="text-base font-semibold text-[#0F1E36] dark:text-white">
                    {aiSummary.headline}
                  </p>
                </div>
                <div className="grid md:grid-cols-2 gap-6 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm">
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-2">Observed Patterns</p>
                    <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {aiSummary.bottlenecks.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-2">Suggested Actions</p>
                    <ul className="space-y-1.5 text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {aiSummary.recommendations.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        )}

        {/* 8 Core KPI Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1A2E] rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
          {[
            { label: 'Total Visitors Today', value: metrics.totalVisitorsToday },
            { label: 'Total Appointments', value: metrics.totalAppointments },
            { label: 'Completed Tokens', value: metrics.completedTokens },
            { label: 'Cancelled Records', value: metrics.cancelledCount },
            { label: 'Avg. Waiting Time', value: `${metrics.avgWaitMin} min` },
            { label: 'Avg. Service Time', value: `${metrics.avgServiceMin} min` },
            { label: 'Peak Visiting Hour', value: metrics.peakHour },
            { label: 'Skipped / No-Show Rate', value: `${metrics.noShowPercent}%` },
          ].map((k, idx) => (
            <div
              key={k.label}
              className={`p-5 ${idx % 4 !== 0 ? 'lg:border-l border-slate-200 dark:border-slate-800' : ''}`}
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">{k.label}</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F1E36] dark:text-white">
                {k.value}
              </p>
            </div>
          ))}
        </div>

        {/* Charts */}
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white mb-1">
              Weekly Visitor & Completion Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Daily totals from Firestore historical records
            </p>
            {dailyStats.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-slate-500">
                No historical stats yet. Initialize demo data in Settings to populate trends.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailyStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="totalVisitors"
                      name="Visitors"
                      stroke="#0F1E36"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="completedTokens"
                      name="Completed"
                      stroke="#2563EB"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white mb-1">
              Peak Visiting Hours
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Hourly arrival distribution for today
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.hourlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" opacity={0.35} />
                  <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="visitors" name="Visitors" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        {/* Department Performance Breakdown */}
        <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
              Department Breakdown (Today)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F7F9FC] dark:bg-[#0B1426] text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left font-medium px-6 py-3">Department</th>
                  <th className="text-right font-medium px-6 py-3">Currently Waiting</th>
                  <th className="text-right font-medium px-6 py-3">Completed</th>
                  <th className="text-right font-medium px-6 py-3">Avg. Service Duration</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {metrics.serviceBreakdown.map((row) => (
                  <tr key={row.name}>
                    <td className="px-6 py-3 font-medium text-[#0F1E36] dark:text-slate-100">
                      {row.name}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">{row.waiting}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">{row.completed}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums">
                      {row.avgServiceMin} min
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </WorkspaceShell>
  );
}
