import { useMemo, useState, type FormEvent } from 'react';
import { CalendarPlus, CheckCircle2, QrCode } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { TokenReceiptModal } from '../components/TokenReceiptModal';
import { useApp } from '../context/AppContext';
import {
  bookAppointment,
  calculateQueueMetrics,
  computeTimeSlots,
  formatDateKey,
} from '../lib/queueEngine';
import type { TokenRecord } from '../types/queue';

export function BookAppointmentPage() {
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

  const todayKey = formatDateKey();
  const [date, setDate] = useState(todayKey);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    appointmentId: string;
    serviceName: string;
    date: string;
    time: string;
    tokenId?: string;
    tokenNumber?: string;
  } | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const selectedService = services.find((s) => s.serviceId === selectedServiceId) || services[0];
  const slots = useMemo(
    () => (selectedService ? computeTimeSlots(selectedService) : []),
    [selectedService],
  );

  const linkedToken: TokenRecord | null = confirmed?.tokenId
    ? myTokens.find((t) => t.tokenId === confirmed.tokenId) || null
    : null;

  const liveMetrics = useMemo(() => {
    if (!linkedToken || !selectedService) return null;
    return calculateQueueMetrics(queueBoard, selectedService, linkedToken.seqNumber);
  }, [linkedToken, queueBoard, selectedService]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !selectedService || !selectedSlot) {
      showToast('Please select a department, date, and time slot.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await bookAppointment({
        visitorId: user.uid,
        visitorName: profile?.name || user.displayName || 'Visitor',
        service: selectedService,
        appointmentDate: date,
        appointmentTime: selectedSlot,
        notes,
      });
      setConfirmed({
        appointmentId: res.appointmentId,
        serviceName: selectedService.name,
        date,
        time: selectedSlot,
        tokenId: res.tokenId,
        tokenNumber: res.tokenNumber,
      });
      setNotes('');
      showToast(
        res.tokenNumber
          ? `Appointment booked. Live token ${res.tokenNumber} issued.`
          : 'Appointment confirmed.',
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to book appointment.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell
      mode="visitor"
      title="Book an Appointment"
      subtitle="Reserve a dedicated time slot with duplicate booking protection"
    >
      {confirmed ? (
        <div className="max-w-xl mx-auto bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto mb-3" />
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Appointment Confirmed
          </p>
          <h2 className="mt-2 text-2xl font-bold text-[#0F1E36] dark:text-white">
            {confirmed.serviceName}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 font-mono tabular-nums">
            {confirmed.date} · {confirmed.time}
          </p>
          {confirmed.tokenNumber && (
            <div className="my-6 py-4 border-y border-slate-200 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your Same-Day Live Queue Token
              </p>
              <p className="mt-1 font-mono text-5xl font-semibold tabular-nums text-[#0F1E36] dark:text-white">
                {confirmed.tokenNumber}
              </p>
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {confirmed.tokenNumber && (
              <>
                <button
                  type="button"
                  onClick={() => navigate('live-tracking')}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                >
                  Track Live Queue
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-[#0F1E36] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4" />
                  QR Pass
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => navigate('history')}
              className="px-4 py-2.5 text-sm font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              View Booking History
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6">
            <div>
              <label className="block text-sm font-semibold text-[#0F1E36] dark:text-white mb-2">
                Service Department
              </label>
              <select
                value={selectedService?.serviceId || ''}
                onChange={(e) => {
                  setSelectedServiceId(e.target.value);
                  setSelectedSlot('');
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                {services.map((s) => (
                  <option key={s.serviceId} value={s.serviceId}>
                    {s.name} (Prefix {s.prefix} · ~{s.avgDurationMin} min)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0F1E36] dark:text-white mb-2">
                Appointment Date
              </label>
              <input
                type="date"
                required
                min={todayKey}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSelectedSlot('');
                }}
                className="w-full sm:w-64 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              {date === todayKey && (
                <p className="mt-1.5 text-xs text-[#2563EB] dark:text-blue-400">
                  Same-day bookings automatically receive an active digital queue token so you can track live position immediately.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0F1E36] dark:text-white mb-3">
                Select Available Time Slot
              </label>
              {slots.length === 0 ? (
                <p className="text-xs text-slate-500">No slots configured for this department.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {slots.map((slot) => {
                    const active = selectedSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`py-2.5 px-3 text-xs font-mono font-medium rounded-lg border transition-colors whitespace-nowrap tabular-nums ${
                          active
                            ? 'bg-[#0F1E36] text-white border-[#0F1E36] dark:bg-[#2563EB] dark:border-[#2563EB]'
                            : 'bg-white dark:bg-[#0B1426] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#2563EB]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0F1E36] dark:text-white mb-2">
                Notes (optional)
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any reference number or preparation details..."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] text-[#0F1E36] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <aside className="lg:col-span-4 bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
              Booking Summary
            </h2>
            <div className="space-y-3 text-sm border-b border-slate-200 dark:border-slate-800 pb-5">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Centre</span>
                <span className="font-medium text-right">
                  {activeCentre?.centreName || 'CityCare Service Centre'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Department</span>
                <span className="font-medium text-right">{selectedService?.name || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Date</span>
                <span className="font-mono tabular-nums">{date}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Time Slot</span>
                <span className="font-mono tabular-nums">{selectedSlot || 'Not selected'}</span>
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting || !selectedSlot || !selectedService || !online}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4" />
              {submitting ? 'Confirming...' : 'Confirm Appointment'}
            </button>
          </aside>
        </form>
      )}

      <TokenReceiptModal
        token={receiptOpen ? linkedToken : null}
        centre={activeCentre}
        peopleAhead={liveMetrics?.peopleAhead || 0}
        estimatedMinutes={liveMetrics?.estimatedMinutes || 0}
        onClose={() => setReceiptOpen(false)}
      />
    </WorkspaceShell>
  );
}
