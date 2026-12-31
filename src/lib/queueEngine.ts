import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AppointmentRecord,
  NotificationType,
  QueueBoardItem,
  ServiceDepartment,
  TokenRecord,
  TokenStatus,
  TokenType,
} from '../types/queue';

export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTokenNumber(prefix: string, seqNumber: number): string {
  return `${prefix}${String(seqNumber).padStart(3, '0')}`;
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function formatTimestampTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatTimestampDateTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  return ts.toDate().toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function computeTimeSlots(service: ServiceDepartment): string[] {
  const slots: string[] = [];
  const startMin = service.slotStartHour * 60;
  const endMin = service.slotEndHour * 60;
  const step = Math.max(15, service.slotIntervalMin || 30);

  for (let m = startMin; m < endMin; m += step) {
    const h24 = Math.floor(m / 60);
    const min = m % 60;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    slots.push(`${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${period}`);
  }
  return slots;
}

export interface WaitEstimateResult {
  avgServiceMin: number;
  peopleAhead: number;
  estimatedMinutes: number;
  currentlyServing: QueueBoardItem | null;
  waitingList: QueueBoardItem[];
  sampleCount: number;
}

export function calculateQueueMetrics(
  boardItems: QueueBoardItem[],
  service: ServiceDepartment | undefined,
  targetSeqNumber?: number,
): WaitEstimateResult {
  const todayKey = formatDateKey();
  const serviceItems = boardItems.filter(
    (item) => item.serviceId === service?.serviceId && item.dateKey === todayKey,
  );

  const completedWithDuration = serviceItems
    .filter(
      (item) =>
        item.status === 'completed' &&
        typeof item.serviceDurationMinutes === 'number' &&
        item.serviceDurationMinutes > 0,
    )
    .slice(0, 12);

  const fallbackAvg = service?.avgDurationMin ?? 6;
  const avgServiceMin =
    completedWithDuration.length > 0
      ? Math.max(
          1,
          Math.round(
            completedWithDuration.reduce((sum, item) => sum + (item.serviceDurationMinutes || 0), 0) /
              completedWithDuration.length,
          ),
        )
      : fallbackAvg;

  const servingItems = serviceItems
    .filter((item) => item.status === 'serving')
    .sort((a, b) => a.seqNumber - b.seqNumber);

  const waitingList = serviceItems
    .filter((item) => item.status === 'waiting')
    .sort((a, b) => a.seqNumber - b.seqNumber);

  let peopleAhead = waitingList.length;
  if (typeof targetSeqNumber === 'number') {
    peopleAhead = waitingList.filter((item) => item.seqNumber < targetSeqNumber).length;
  }

  return {
    avgServiceMin,
    peopleAhead,
    estimatedMinutes: peopleAhead * avgServiceMin,
    currentlyServing: servingItems[0] || null,
    waitingList,
    sampleCount: completedWithDuration.length,
  };
}

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  tokenNumber?: string;
}): Promise<void> {
  const notificationId = makeSafeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', notificationId), {
      notificationId,
      userId: params.userId.slice(0, 128),
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 400),
      type: params.type,
      ...(params.tokenNumber ? { tokenNumber: params.tokenNumber.slice(0, 16) } : {}),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Do not block primary queue operation if a notification write fails
    console.warn('Notification creation skipped:', err);
  }
}

export async function generateTokenAtomic(params: {
  visitorId: string;
  visitorName: string;
  service: ServiceDepartment;
  type: TokenType;
  appointmentDate?: string;
  appointmentTime?: string;
  notes?: string;
  isStaffWalkIn?: boolean;
}): Promise<{ tokenId: string; tokenNumber: string; seqNumber: number }> {
  const { visitorId, visitorName, service, type, appointmentDate, appointmentTime, notes } = params;
  const dateKey = formatDateKey();
  const tokenId = makeSafeId('tkn');
  const counterRef = doc(db, 'counters', service.serviceId);
  const tokenRef = doc(db, 'tokens', tokenId);
  const boardRef = doc(db, 'queueBoard', tokenId);

  const safeName = visitorName.trim().slice(0, 100) || 'Visitor';
  const safeNotes = notes?.trim().slice(0, 300);

  let generated: { tokenId: string; tokenNumber: string; seqNumber: number };

  try {
    generated = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      if (!counterSnap.exists()) {
        throw new Error(
          'Queue counter is not initialized for this department yet. Ask staff to initialize CityCare Service Centre in Settings.',
        );
      }
      const counterData = counterSnap.data();
      const sameDay = counterData.dateKey === dateKey;
      const nextNum = sameDay ? Number(counterData.lastNumber || 0) + 1 : 1;
      const prefix = String(counterData.prefix || service.prefix).toUpperCase().slice(0, 4);
      const tokenNumber = formatTokenNumber(prefix, nextNum);

      tx.update(counterRef, {
        dateKey,
        lastNumber: nextNum,
        updatedAt: serverTimestamp(),
      });

      const tokenPayload: Record<string, unknown> = {
        tokenId,
        tokenNumber,
        visitorId,
        visitorName: safeName,
        centreId: service.centreId,
        serviceId: service.serviceId,
        serviceName: service.name.slice(0, 100),
        prefix,
        seqNumber: nextNum,
        dateKey,
        type,
        status: 'waiting' as TokenStatus,
        queuePosition: Math.max(0, nextNum - 1),
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (appointmentDate) tokenPayload.appointmentDate = appointmentDate.slice(0, 16);
      if (appointmentTime) tokenPayload.appointmentTime = appointmentTime.slice(0, 32);
      if (safeNotes) tokenPayload.notes = safeNotes;

      const boardPayload: Record<string, unknown> = {
        tokenId,
        tokenNumber,
        centreId: service.centreId,
        serviceId: service.serviceId,
        serviceName: service.name.slice(0, 100),
        prefix,
        seqNumber: nextNum,
        dateKey,
        status: 'waiting' as TokenStatus,
        type,
        isDemo: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (appointmentTime) boardPayload.appointmentTime = appointmentTime.slice(0, 32);

      tx.set(tokenRef, tokenPayload);
      tx.set(boardRef, boardPayload);

      return { tokenId, tokenNumber, seqNumber: nextNum };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Queue counter is not initialized')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'tokens');
  }

  await createNotification({
    userId: visitorId,
    title: 'Token Generated',
    message: `Your ${type === 'appointment' ? 'appointment' : 'walk-in'} token ${generated.tokenNumber} for ${service.name} has been added to the live queue.`,
    type: 'token_generated',
    tokenNumber: generated.tokenNumber,
  });

  return generated;
}

export async function bookAppointment(params: {
  visitorId: string;
  visitorName: string;
  service: ServiceDepartment;
  appointmentDate: string;
  appointmentTime: string;
  notes?: string;
}): Promise<{ appointmentId: string; tokenNumber?: string; tokenId?: string }> {
  const { visitorId, visitorName, service, appointmentDate, appointmentTime, notes } = params;
  const safeTimeKey = appointmentTime.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const slotKey = `${service.centreId}:${service.serviceId}:${appointmentDate}:${safeTimeKey}`.slice(0, 128);

  // Duplicate booking prevention for same visitor & slot
  try {
    const dupQuery = query(
      collection(db, 'appointments'),
      where('visitorId', '==', visitorId),
      where('slotKey', '==', slotKey),
      limit(5),
    );
    const dupSnap = await getDocs(dupQuery);
    const activeDup = dupSnap.docs.find((d) => d.data().status !== 'cancelled');
    if (activeDup) {
      throw new Error('You already have an active appointment booked for this service and time slot.');
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('already have an active appointment')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.LIST, 'appointments');
  }

  const todayKey = formatDateKey();
  let linkedToken: { tokenId: string; tokenNumber: string } | undefined;

  if (appointmentDate === todayKey) {
    linkedToken = await generateTokenAtomic({
      visitorId,
      visitorName,
      service,
      type: 'appointment',
      appointmentDate,
      appointmentTime,
      notes,
    });
  }

  const appointmentId = makeSafeId('apt');
  const payload: Record<string, unknown> = {
    appointmentId,
    visitorId,
    visitorName: visitorName.trim().slice(0, 100) || 'Visitor',
    centreId: service.centreId,
    serviceId: service.serviceId,
    serviceName: service.name.slice(0, 100),
    appointmentDate,
    appointmentTime: appointmentTime.slice(0, 32),
    slotKey,
    status: linkedToken ? 'checked-in' : 'confirmed',
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (linkedToken) {
    payload.tokenId = linkedToken.tokenId;
    payload.tokenNumber = linkedToken.tokenNumber;
  }
  if (notes?.trim()) {
    payload.notes = notes.trim().slice(0, 300);
  }

  try {
    await setDoc(doc(db, 'appointments', appointmentId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'appointments');
  }

  await createNotification({
    userId: visitorId,
    title: 'Appointment Confirmed',
    message: linkedToken
      ? `Confirmed for ${service.name} today at ${appointmentTime}. Your live token is ${linkedToken.tokenNumber}.`
      : `Confirmed for ${service.name} on ${appointmentDate} at ${appointmentTime}.`,
    type: 'appointment_confirmed',
    tokenNumber: linkedToken?.tokenNumber,
  });

  return {
    appointmentId,
    tokenId: linkedToken?.tokenId,
    tokenNumber: linkedToken?.tokenNumber,
  };
}

export async function cancelTokenAtomic(token: TokenRecord): Promise<void> {
  const tokenRef = doc(db, 'tokens', token.tokenId);
  const boardRef = doc(db, 'queueBoard', token.tokenId);
  try {
    await runTransaction(db, async (tx) => {
      tx.update(tokenRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      tx.update(boardRef, {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tokens/${token.tokenId}`);
  }

  await createNotification({
    userId: token.visitorId,
    title: 'Token Cancelled',
    message: `Token ${token.tokenNumber} for ${token.serviceName} has been cancelled.`,
    type: 'token_cancelled',
    tokenNumber: token.tokenNumber,
  });
}

export async function cancelAppointment(appointment: AppointmentRecord): Promise<void> {
  try {
    await updateDoc(doc(db, 'appointments', appointment.appointmentId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appointments/${appointment.appointmentId}`);
  }

  await createNotification({
    userId: appointment.visitorId,
    title: 'Appointment Cancelled',
    message: `Your appointment for ${appointment.serviceName} on ${appointment.appointmentDate} at ${appointment.appointmentTime} was cancelled.`,
    type: 'token_cancelled',
    tokenNumber: appointment.tokenNumber,
  });
}

export async function callNextTokenAction(params: {
  serviceId: string;
  counterNumber: number;
  tokens: TokenRecord[];
}): Promise<TokenRecord | null> {
  const { serviceId, counterNumber, tokens } = params;
  const todayKey = formatDateKey();
  const waiting = tokens
    .filter((t) => t.serviceId === serviceId && t.dateKey === todayKey && t.status === 'waiting')
    .sort((a, b) => a.seqNumber - b.seqNumber);

  if (waiting.length === 0) return null;

  const target = waiting[0];
  const tokenRef = doc(db, 'tokens', target.tokenId);
  const boardRef = doc(db, 'queueBoard', target.tokenId);
  const counterRef = doc(db, 'counters', serviceId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(tokenRef);
      if (!snap.exists()) throw new Error('Selected token no longer exists.');
      if (snap.data().status !== 'waiting') {
        throw new Error('This token was already updated by another staff member. Refreshing queue.');
      }

      tx.update(tokenRef, {
        status: 'serving',
        counterNumber,
        calledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(boardRef, {
        status: 'serving',
        counterNumber,
        calledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      tx.update(counterRef, {
        currentServingNumber: target.tokenNumber,
        currentServingTokenId: target.tokenId,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('another staff member')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `tokens/${target.tokenId}`);
  }

  // Notify called visitor
  await createNotification({
    userId: target.visitorId,
    title: 'Your Token Is Called',
    message: `Please proceed to Counter ${counterNumber} with token ${target.tokenNumber} (${target.serviceName}).`,
    type: 'token_called',
    tokenNumber: target.tokenNumber,
  });

  // Notify next 2 visitors that their turn is approaching
  const approaching = waiting.slice(1, 3);
  for (let i = 0; i < approaching.length; i++) {
    const nextVisitor = approaching[i];
    await createNotification({
      userId: nextVisitor.visitorId,
      title: 'Your Turn Is Approaching',
      message: `Token ${nextVisitor.tokenNumber} is ${i === 0 ? 'next in line' : '2nd in line'} for ${nextVisitor.serviceName}. Please stay nearby.`,
      type: 'turn_approaching',
      tokenNumber: nextVisitor.tokenNumber,
    });
  }

  return target;
}

export async function updateTokenStatusStaff(params: {
  token: TokenRecord;
  newStatus: TokenStatus;
  counterNumber?: number;
}): Promise<void> {
  const { token, newStatus, counterNumber } = params;
  const tokenRef = doc(db, 'tokens', token.tokenId);
  const boardRef = doc(db, 'queueBoard', token.tokenId);
  const counterRef = doc(db, 'counters', token.serviceId);

  let measuredMinutes: number | undefined;
  if (newStatus === 'completed') {
    const calledMs = token.calledAt?.toDate ? token.calledAt.toDate().getTime() : null;
    if (calledMs) {
      const diffMin = (Date.now() - calledMs) / 60000;
      measuredMinutes = Math.max(1, Math.min(60, Math.round(diffMin * 10) / 10));
    } else {
      measuredMinutes = 6;
    }
  }

  const batch = writeBatch(db);
  const tokenUpdate: Record<string, unknown> = {
    status: newStatus,
    updatedAt: serverTimestamp(),
  };
  const boardUpdate: Record<string, unknown> = {
    status: newStatus,
    updatedAt: serverTimestamp(),
  };

  if (newStatus === 'serving') {
    const assignedCounter = counterNumber || token.counterNumber || 1;
    tokenUpdate.counterNumber = assignedCounter;
    tokenUpdate.calledAt = serverTimestamp();
    boardUpdate.counterNumber = assignedCounter;
    boardUpdate.calledAt = serverTimestamp();
    batch.update(counterRef, {
      currentServingNumber: token.tokenNumber,
      currentServingTokenId: token.tokenId,
      updatedAt: serverTimestamp(),
    });
  } else if (newStatus === 'completed') {
    tokenUpdate.completedAt = serverTimestamp();
    tokenUpdate.serviceDurationMinutes = measuredMinutes;
    boardUpdate.completedAt = serverTimestamp();
    boardUpdate.serviceDurationMinutes = measuredMinutes;
  }

  batch.update(tokenRef, tokenUpdate);
  batch.update(boardRef, boardUpdate);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tokens/${token.tokenId}`);
  }

  if (newStatus === 'completed') {
    // Update today's dailyStats document incrementally
    const dateKey = formatDateKey();
    const statsRef = doc(db, 'dailyStats', dateKey);
    try {
      const snap = await getDoc(statsRef);
      if (snap.exists()) {
        await updateDoc(statsRef, {
          completedTokens: increment(1),
          avgServiceMin: measuredMinutes || snap.data().avgServiceMin || 6,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal analytics update
    }
  }

  if (newStatus === 'serving') {
    await createNotification({
      userId: token.visitorId,
      title: 'Token Recalled',
      message: `Token ${token.tokenNumber} has been recalled to Counter ${counterNumber || token.counterNumber || 1}.`,
      type: 'token_called',
      tokenNumber: token.tokenNumber,
    });
  } else if (newStatus === 'skipped') {
    await createNotification({
      userId: token.visitorId,
      title: 'Token Skipped',
      message: `Token ${token.tokenNumber} was skipped. Please contact the service desk to be recalled.`,
      type: 'info',
      tokenNumber: token.tokenNumber,
    });
  } else if (newStatus === 'paused') {
    await createNotification({
      userId: token.visitorId,
      title: 'Token Paused',
      message: `Token ${token.tokenNumber} is temporarily paused by staff.`,
      type: 'info',
      tokenNumber: token.tokenNumber,
    });
  } else if (newStatus === 'cancelled') {
    await createNotification({
      userId: token.visitorId,
      title: 'Token Cancelled',
      message: `Token ${token.tokenNumber} has been cancelled by staff.`,
      type: 'token_cancelled',
      tokenNumber: token.tokenNumber,
    });
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(notifications: { notificationId: string; isRead: boolean }[]): Promise<void> {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const n of unread.slice(0, 50)) {
    batch.update(doc(db, 'notifications', n.notificationId), { isRead: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'notifications');
  }
}

export function downloadCsvReport(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
