import { ArrowRight, Clock, Monitor, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEPARTMENT_IMAGES, HERO_LOBBY_IMAGE } from '../lib/demoSeed';
import { calculateQueueMetrics } from '../lib/queueEngine';

const FALLBACK_DEPARTMENTS = [
  {
    serviceId: 'general-consultation',
    name: 'General Consultation',
    prefix: 'A',
    avgDurationMin: 6,
    counters: 2,
    description: 'Primary health screenings, routine check-ups, and general practitioner consultations.',
    imageUrl: DEPARTMENT_IMAGES.consultation,
  },
  {
    serviceId: 'document-verification',
    name: 'Document Verification',
    prefix: 'B',
    avgDurationMin: 8,
    counters: 2,
    description: 'Identity verification, academic transcripts, administrative clearances, and certificates.',
    imageUrl: DEPARTMENT_IMAGES.documents,
  },
  {
    serviceId: 'customer-support',
    name: 'Customer Support',
    prefix: 'C',
    avgDurationMin: 5,
    counters: 2,
    description: 'Account inquiries, billing resolution, service renewals, and general assistance.',
    imageUrl: DEPARTMENT_IMAGES.support,
  },
];

export function LandingPage() {
  const { navigate, user, isStaff, services, queueBoard, activeCentre } = useApp();

  const displayedServices = services.length > 0 ? services : FALLBACK_DEPARTMENTS;
  const totalWaiting = queueBoard.filter((q) => q.status === 'waiting').length;
  const totalServing = queueBoard.filter((q) => q.status === 'serving').length;
  const totalCompleted = queueBoard.filter((q) => q.status === 'completed').length;

  const avgWaitAll = (() => {
    const completed = queueBoard.filter((q) => q.status === 'completed' && q.serviceDurationMinutes);
    if (completed.length === 0) return 6;
    return Math.round(
      completed.reduce((s, item) => s + (item.serviceDurationMinutes || 0), 0) / completed.length,
    );
  })();

  const handlePrimaryCta = () => {
    if (user) {
      navigate(isStaff ? 'staff-dashboard' : 'visitor-dashboard');
    } else {
      navigate('register');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9FC] dark:bg-[#080F1E] text-[#0F1E36] dark:text-[#E8EEF8]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#080F1E]/95 backdrop-blur border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="text-xl font-bold tracking-tight text-[#0F1E36] dark:text-white whitespace-nowrap shrink-0"
          >
            QueueEase
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#how-it-works" className="hover:text-[#0F1E36] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#departments" className="hover:text-[#0F1E36] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Departments
            </a>
            <button
              type="button"
              onClick={() => navigate('display')}
              className="hover:text-[#0F1E36] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Live Display
            </button>
            <button
              type="button"
              onClick={() => navigate(user && isStaff ? 'staff-dashboard' : 'staff-login')}
              className="hover:text-[#0F1E36] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Staff Portal
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400 mb-3">
              {activeCentre?.centreName || 'CityCare Service Centre'} · Smart Queue Management
            </p>
            <h1
              className="font-bold tracking-tight text-[#0F1E36] dark:text-white text-balance leading-[1.08]"
              style={{ fontSize: 'clamp(2.35rem, 4.2vw, 3.75rem)' }}
            >
              Skip the Waiting. Not Your Turn.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Long lobby lines happen because visitors cannot see queue movement. QueueEase gives every visitor a unique digital token, live position updates, and an honest rolling wait estimate — while staff run every counter from one synchronized console.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePrimaryCta}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                {user ? 'Go to Dashboard' : 'Register as Visitor'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate(user ? 'visitor-dashboard' : 'login')}
                className="px-5 py-3 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-[#0F1E36] dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap"
              >
                Visitor Login
              </button>
              <button
                type="button"
                onClick={() => navigate(user && isStaff ? 'staff-dashboard' : 'staff-login')}
                className="px-3 py-3 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap"
              >
                Staff Login
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden bg-[#0F1E36]">
              <img
                src={HERO_LOBBY_IMAGE}
                alt="Modern service centre lobby with calm waiting area"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080F1E]/70 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
                <div>
                  <p className="text-xs text-blue-100">Now Serving Live</p>
                  <p className="font-mono text-2xl font-semibold tabular-nums mt-0.5">
                    {queueBoard.find((q) => q.status === 'serving')?.tokenNumber || 'A003'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('display')}
                  className="text-xs font-medium text-white underline underline-offset-4 hover:text-blue-200 whitespace-nowrap"
                >
                  Open Lobby Display
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column KPI strip below hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1A2E] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">Currently Serving</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F1E36] dark:text-white">
              {totalServing}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">Visitors Waiting</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F1E36] dark:text-white">
              {totalWaiting}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">Completed Today</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F1E36] dark:text-white">
              {totalCompleted}
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">Avg. Service Time</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0F1E36] dark:text-white">
              {avgWaitAll} min
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400 mb-2">
            How QueueEase Works
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[#0F1E36] dark:text-white text-balance">
            Four clear steps from booking to service completion
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            {
              step: '01.',
              title: 'Choose a Department',
              copy: 'Select General Consultation, Document Verification, or Customer Support at CityCare Service Centre.',
            },
            {
              step: '02.',
              title: 'Book or Join Walk-In',
              copy: 'Reserve an available date and time slot, or generate an instant walk-in token with atomic numbering.',
            },
            {
              step: '03.',
              title: 'Track Live Progress',
              copy: 'Watch the currently serving token, people ahead, and rolling wait-time estimate update automatically.',
            },
            {
              step: '04.',
              title: 'Step Up When Called',
              copy: 'Receive in-app notifications as your turn approaches and present your scannable QR receipt at the counter.',
            },
          ].map((item) => (
            <div key={item.step} className="pt-5 border-t border-slate-300 dark:border-slate-700">
              <p className="font-mono text-xs text-[#2563EB] dark:text-blue-400 mb-3 tabular-nums">
                {item.step}
              </p>
              <h3 className="text-lg font-semibold text-[#0F1E36] dark:text-white mb-2">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.copy}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Departments */}
      <section id="departments" className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400 mb-2">
              Available Departments
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#0F1E36] dark:text-white">
              {activeCentre?.centreName || 'CityCare Service Centre'}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {activeCentre?.address || '420 Harbour View Avenue, Downtown District'} ·{' '}
              {activeCentre?.operatingHours || 'Mon–Sat · 08:30 AM – 06:30 PM'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('display')}
            className="text-sm font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            View waiting-room screen
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {displayedServices.map((svc) => {
            const metrics = calculateQueueMetrics(queueBoard, svc as never);
            return (
              <div
                key={svc.serviceId}
                className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <img
                    src={svc.imageUrl || DEPARTMENT_IMAGES.consultation}
                    alt={svc.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                    Prefix {svc.prefix} · {svc.counters} counters · ~{metrics.avgServiceMin} min avg
                  </div>
                  <h3 className="text-lg font-semibold text-[#0F1E36] dark:text-white mb-2">
                    {svc.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                    {svc.description}
                  </p>
                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                      Serving: {metrics.currentlyServing?.tokenNumber || '—'} · {metrics.waitingList.length} waiting
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(user ? 'generate-token' : 'register')}
                      className="font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Join queue
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section className="max-w-7xl mx-auto px-6 py-16 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-[#0F1E36] text-white rounded-xl p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-blue-200 mb-3">Real-Time Architecture</p>
              <h3 className="text-2xl font-bold tracking-tight text-balance max-w-lg">
                Synchronized across every visitor phone, staff desk, and waiting-room TV
              </h3>
              <p className="mt-3 text-sm text-blue-100/85 max-w-xl leading-relaxed">
                Atomic Firestore transactions prevent duplicate token numbers even under simultaneous requests. When staff calls or completes a token, every connected dashboard recalculates position and rolling wait time instantly.
              </p>
            </div>
            <div className="mt-8 grid sm:grid-cols-3 gap-6 pt-6 border-t border-white/15 text-xs">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white">Rolling Wait Estimates</p>
                  <p className="text-blue-200/80 mt-0.5">Calculated from actual completed durations</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white">PII-Isolated Queue Board</p>
                  <p className="text-blue-200/80 mt-0.5">Public displays never expose personal data</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Monitor className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white">Lobby TV Display</p>
                  <p className="text-blue-200/80 mt-0.5">Dedicated high-contrast screen for halls</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col justify-between">
            <div>
              <Users className="w-5 h-5 text-[#2563EB] dark:text-blue-400 mb-4" />
              <h3 className="text-lg font-semibold text-[#0F1E36] dark:text-white mb-2">
                Separate Visitor & Staff Workspaces
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Visitors get mobile-first booking, QR token passes, and turn alerts. Staff get CALL NEXT, PAUSE, SKIP, COMPLETE, and RECALL controls with live analytics and CSV exports.
              </p>
            </div>
            <div className="mt-6 flex items-center gap-3">
              <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Responsive on mobile, tablet, and desktop
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1426]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-[#0F1E36] dark:text-white">
            QueueEase — Skip the Waiting. Not Your Turn.
          </span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => navigate('login')} className="hover:text-[#0F1E36] dark:hover:text-white">
              Visitor Login
            </button>
            <button type="button" onClick={() => navigate('register')} className="hover:text-[#0F1E36] dark:hover:text-white">
              Register
            </button>
            <button type="button" onClick={() => navigate('staff-login')} className="hover:text-[#0F1E36] dark:hover:text-white">
              Staff Login
            </button>
            <button type="button" onClick={() => navigate('display')} className="hover:text-[#0F1E36] dark:hover:text-white">
              Lobby Display
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
