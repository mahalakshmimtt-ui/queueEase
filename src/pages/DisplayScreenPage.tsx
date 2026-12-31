import { useEffect, useState } from 'react';
import { ArrowLeft, Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateQueueMetrics } from '../lib/queueEngine';

export function DisplayScreenPage() {
  const { navigate, activeCentre, services, queueBoard, darkMode, toggleDarkMode, online } = useApp();
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="min-h-screen bg-[#080F1E] text-white flex flex-col">
      <header className="px-6 sm:px-10 h-20 border-b border-white/10 flex items-center justify-between gap-4">
        <div>
          <p className="text-xl font-bold tracking-tight">QueueEase</p>
          <p className="text-xs text-blue-200">
            {activeCentre?.centreName || 'CityCare Service Centre'} · Waiting Room Display
          </p>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 text-xs ${
              online ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {online ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {online ? 'Live' : 'Reconnecting'}
          </span>
          <span className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums">
            {clock}
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="p-2 rounded-lg border border-white/15 hover:bg-white/10"
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-white/20 hover:bg-white/10 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Exit
          </button>
        </div>
      </header>

      <main className="flex-1 p-6 sm:p-10 grid lg:grid-cols-3 gap-6">
        {services.length === 0 ? (
          <div className="lg:col-span-3 flex items-center justify-center border border-white/10 rounded-2xl p-12 text-blue-200">
            Waiting for service departments to be configured...
          </div>
        ) : (
          services.map((svc) => {
            const m = calculateQueueMetrics(queueBoard, svc);
            const nextThree = m.waitingList.slice(0, 4);
            return (
              <div
                key={svc.serviceId}
                className="bg-[#0F1E36] border border-white/10 rounded-2xl p-7 flex flex-col"
              >
                <p className="text-sm font-medium text-blue-200">{svc.name}</p>
                <p className="text-xs text-blue-300/70 mt-0.5">
                  Prefix {svc.prefix} · ~{m.avgServiceMin} min avg service
                </p>

                <div className="my-8 py-8 border-y border-white/15 text-center">
                  <p className="text-xs text-blue-200 mb-2">Now Serving</p>
                  <p className="font-mono text-7xl sm:text-8xl font-bold tracking-tight tabular-nums text-white">
                    {m.currentlyServing?.tokenNumber || '—'}
                  </p>
                  <p className="mt-3 text-sm text-blue-200 font-medium">
                    {m.currentlyServing
                      ? `Counter ${m.currentlyServing.counterNumber || 1}`
                      : 'Standing by'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-blue-200 mb-3">
                    Next in Queue ({m.waitingList.length} waiting)
                  </p>
                  {nextThree.length === 0 ? (
                    <p className="text-sm text-blue-300/60">No visitors waiting</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      {nextThree.map((item) => (
                        <div
                          key={item.tokenId}
                          className="py-3 px-4 rounded-xl bg-white/5 border border-white/10 text-center"
                        >
                          <p className="font-mono text-2xl font-semibold tabular-nums">
                            {item.tokenNumber}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </main>
    </div>
  );
}
