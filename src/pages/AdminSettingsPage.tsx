import { useEffect, useState, type FormEvent } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Database, RefreshCw, Save, ShieldPlus } from 'lucide-react';
import { WorkspaceShell } from '../components/WorkspaceShell';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { resetDemoEnvironment, seedDemoEnvironment } from '../lib/demoSeed';
import type { ServiceDepartment } from '../types/queue';

export function AdminSettingsPage() {
  const { user, isAdmin, activeCentre, services, online, showToast } = useApp();

  const [centreName, setCentreName] = useState('');
  const [address, setAddress] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [slotDurationMin, setSlotDurationMin] = useState(30);
  const [slotCapacity, setSlotCapacity] = useState(4);
  const [savingCentre, setSavingCentre] = useState(false);

  const [staffUid, setStaffUid] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffName, setStaffName] = useState('');
  const [grantingStaff, setGrantingStaff] = useState(false);

  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  useEffect(() => {
    if (!activeCentre) return;
    setCentreName(activeCentre.centreName);
    setAddress(activeCentre.address);
    setOperatingHours(activeCentre.operatingHours);
    setSlotDurationMin(activeCentre.slotDurationMin);
    setSlotCapacity(activeCentre.slotCapacity);
  }, [activeCentre]);

  const handleSaveCentre = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeCentre) return;
    setSavingCentre(true);
    try {
      await updateDoc(doc(db, 'centres', activeCentre.centreId), {
        centreName: centreName.trim().slice(0, 120),
        address: address.trim().slice(0, 240),
        operatingHours: operatingHours.trim().slice(0, 120),
        slotDurationMin: Number(slotDurationMin),
        slotCapacity: Number(slotCapacity),
        updatedAt: serverTimestamp(),
      });
      showToast('Service centre settings saved.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `centres/${activeCentre.centreId}`);
    } finally {
      setSavingCentre(false);
    }
  };

  const handleUpdateService = async (
    svc: ServiceDepartment,
    patch: Partial<Pick<ServiceDepartment, 'isActive' | 'counters' | 'avgDurationMin' | 'slotIntervalMin'>>,
  ) => {
    try {
      await updateDoc(doc(db, 'services', svc.serviceId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      showToast(`Updated ${svc.name}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update department.', 'error');
    }
  };

  const handleGrantStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!staffUid.trim() || !staffEmail.trim()) return;
    setGrantingStaff(true);
    try {
      await setDoc(doc(db, 'staff', staffUid.trim()), {
        userId: staffUid.trim(),
        email: staffEmail.trim().slice(0, 160),
        name: staffName.trim().slice(0, 100) || 'Staff Member',
        grantedAt: serverTimestamp(),
      });
      showToast('Staff access granted.', 'success');
      setStaffUid('');
      setStaffEmail('');
      setStaffName('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to grant staff access.', 'error');
    } finally {
      setGrantingStaff(false);
    }
  };

  const handleSeed = async () => {
    if (!user) return;
    setDemoBusy(true);
    try {
      await seedDemoEnvironment(user.uid);
      showToast('Demo environment initialized.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Seed failed.', 'error');
    } finally {
      setDemoBusy(false);
    }
  };

  const handleResetDemo = async () => {
    if (!user) return;
    setDemoBusy(true);
    try {
      await resetDemoEnvironment(user.uid);
      showToast('Demo records reset cleanly. Real user records were preserved.', 'success');
      setResetConfirmOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demo reset failed.', 'error');
    } finally {
      setDemoBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <WorkspaceShell
        mode="staff"
        title="Admin Settings"
        subtitle="Restricted to administrators"
      >
        <div className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Only administrator accounts can modify service centre configuration, staff permissions, or demo datasets.
          </p>
        </div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      mode="staff"
      title="Admin Settings"
      subtitle="Configure CityCare Service Centre, departments, staff access, and demo records"
    >
      <div className="space-y-8 max-w-4xl">
        {/* Demo Data Controls */}
        <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-[#2563EB]" />
              Demo Dataset Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Seeds 15 sample visitor tokens, 6 appointments, and 7-day trend data marked separately from real records.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!activeCentre && (
              <button
                type="button"
                disabled={demoBusy || !online}
                onClick={handleSeed}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] whitespace-nowrap disabled:opacity-60"
              >
                {demoBusy ? 'Working...' : 'Initialize Demo'}
              </button>
            )}
            <button
              type="button"
              disabled={demoBusy || !online}
              onClick={() => setResetConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          </div>
        </section>

        {/* Service Centre Details */}
        {activeCentre && (
          <form
            onSubmit={handleSaveCentre}
            className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
          >
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
              Service Centre Configuration
            </h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Centre Name
                </label>
                <input
                  type="text"
                  required
                  value={centreName}
                  onChange={(e) => setCentreName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Operating Hours
                </label>
                <input
                  type="text"
                  required
                  value={operatingHours}
                  onChange={(e) => setOperatingHours(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Slot Duration (minutes)
                </label>
                <input
                  type="number"
                  min={10}
                  max={120}
                  value={slotDurationMin}
                  onChange={(e) => setSlotDurationMin(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Visitors per Slot
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={slotCapacity}
                  onChange={(e) => setSlotCapacity(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingCentre || !online}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingCentre ? 'Saving...' : 'Save Centre Settings'}
            </button>
          </form>
        )}

        {/* Department Settings */}
        {services.length > 0 && (
          <section className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white">
                Departments & Counters
              </h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {services.map((svc) => (
                <div
                  key={svc.serviceId}
                  className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F1E36] dark:text-white">
                      {svc.name}{' '}
                      <span className="font-mono text-xs text-slate-500">({svc.prefix})</span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {svc.counters} counters · {svc.avgDurationMin} min default service time ·{' '}
                      {svc.slotIntervalMin} min slots
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1.5">
                      <span className="text-slate-500">Counters</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        defaultValue={svc.counters}
                        onBlur={(e) => {
                          const val = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                          if (val !== svc.counters) handleUpdateService(svc, { counters: val });
                        }}
                        className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] font-mono"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="text-slate-500">Avg min</span>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        defaultValue={svc.avgDurationMin}
                        onBlur={(e) => {
                          const val = Math.max(1, Math.min(120, Number(e.target.value) || 5));
                          if (val !== svc.avgDurationMin) {
                            handleUpdateService(svc, { avgDurationMin: val });
                          }
                        }}
                        className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426] font-mono"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Staff Account Grant */}
        <form
          onSubmit={handleGrantStaff}
          className="bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-white flex items-center gap-2">
              <ShieldPlus className="w-4 h-4 text-[#2563EB]" />
              Authorize Additional Staff Account
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Grant queue management permissions to another signed-in staff user by their Firebase User ID.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Firebase User ID (UID)"
              value={staffUid}
              onChange={(e) => setStaffUid(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426]"
            />
            <input
              type="email"
              required
              placeholder="staff@example.com"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426]"
            />
            <input
              type="text"
              placeholder="Display name"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1426]"
            />
          </div>
          <button
            type="submit"
            disabled={grantingStaff || !online}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            {grantingStaff ? 'Authorizing...' : 'Grant Staff Access'}
          </button>
        </form>
      </div>

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset demo data?"
        description="This deletes existing demo tokens, appointments, and sample analytics records and creates a fresh demo dataset. Real visitor-generated records will remain untouched."
        confirmLabel="Reset Demo Data"
        variant="danger"
        loading={demoBusy}
        onConfirm={handleResetDemo}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </WorkspaceShell>
  );
}
