import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { formatDateKey, formatTokenNumber } from './queueEngine';
import type { TokenStatus } from '../types/queue';

export const DEFAULT_CENTRE_ID = 'citycare';

export const DEPARTMENT_IMAGES = {
  consultation: '/src/assets/images/dept_consultation_1798704784222.jpg',
  documents: '/src/assets/images/dept_documents_1798704783627.jpg',
  support: '/src/assets/images/dept_support_1798704783989.jpg',
};

export const HERO_LOBBY_IMAGE = '/src/assets/images/hero_service_lobby_1798704783586.jpg';

const DEMO_SERVICES = [
  {
    serviceId: 'general-consultation',
    centreId: DEFAULT_CENTRE_ID,
    name: 'General Consultation',
    description: 'Primary health screenings, routine check-ups, and general practitioner consultations.',
    prefix: 'A',
    avgDurationMin: 6,
    counters: 2,
    isActive: true,
    slotStartHour: 9,
    slotEndHour: 17,
    slotIntervalMin: 30,
    imageUrl: DEPARTMENT_IMAGES.consultation,
  },
  {
    serviceId: 'document-verification',
    centreId: DEFAULT_CENTRE_ID,
    name: 'Document Verification',
    description: 'Identity verification, academic transcripts, administrative clearances, and certificates.',
    prefix: 'B',
    avgDurationMin: 8,
    counters: 2,
    isActive: true,
    slotStartHour: 9,
    slotEndHour: 17,
    slotIntervalMin: 30,
    imageUrl: DEPARTMENT_IMAGES.documents,
  },
  {
    serviceId: 'customer-support',
    centreId: DEFAULT_CENTRE_ID,
    name: 'Customer Support',
    description: 'Account inquiries, billing resolution, service renewals, and general assistance.',
    prefix: 'C',
    avgDurationMin: 5,
    counters: 2,
    isActive: true,
    slotStartHour: 9,
    slotEndHour: 17,
    slotIntervalMin: 30,
    imageUrl: DEPARTMENT_IMAGES.support,
  },
];

interface DemoTokenBlueprint {
  id: string;
  serviceId: string;
  seq: number;
  visitorName: string;
  status: TokenStatus;
  type: 'walk-in' | 'appointment';
  appointmentTime?: string;
  counter?: number;
  durationMin?: number;
  minutesAgo: number;
}

const DEMO_TOKEN_BLUEPRINTS: DemoTokenBlueprint[] = [
  // General Consultation (A): 2 completed, 1 serving, 3 waiting, 1 skipped
  { id: 'demo-a-001', serviceId: 'general-consultation', seq: 1, visitorName: 'Priya Sharma (Demo)', status: 'completed', type: 'appointment', appointmentTime: '09:00 AM', counter: 1, durationMin: 5, minutesAgo: 95 },
  { id: 'demo-a-002', serviceId: 'general-consultation', seq: 2, visitorName: 'David Chen (Demo)', status: 'completed', type: 'walk-in', counter: 2, durationMin: 7, minutesAgo: 78 },
  { id: 'demo-a-003', serviceId: 'general-consultation', seq: 3, visitorName: 'Ananya Patel (Demo)', status: 'serving', type: 'appointment', appointmentTime: '09:30 AM', counter: 1, minutesAgo: 42 },
  { id: 'demo-a-004', serviceId: 'general-consultation', seq: 4, visitorName: 'Liam O’Connor (Demo)', status: 'waiting', type: 'walk-in', minutesAgo: 31 },
  { id: 'demo-a-005', serviceId: 'general-consultation', seq: 5, visitorName: 'Meera Nair (Demo)', status: 'waiting', type: 'appointment', appointmentTime: '10:00 AM', minutesAgo: 22 },
  { id: 'demo-a-006', serviceId: 'general-consultation', seq: 6, visitorName: 'Samuel Brooks (Demo)', status: 'waiting', type: 'walk-in', minutesAgo: 11 },
  { id: 'demo-a-007', serviceId: 'general-consultation', seq: 7, visitorName: 'Farah Al-Mansoor (Demo)', status: 'skipped', type: 'walk-in', minutesAgo: 55 },

  // Document Verification (B): 1 completed, 1 serving, 2 waiting, 1 paused
  { id: 'demo-b-001', serviceId: 'document-verification', seq: 1, visitorName: 'Arjun Menon (Demo)', status: 'completed', type: 'appointment', appointmentTime: '09:00 AM', counter: 1, durationMin: 8, minutesAgo: 88 },
  { id: 'demo-b-002', serviceId: 'document-verification', seq: 2, visitorName: 'Sofia Rodriguez (Demo)', status: 'serving', type: 'walk-in', counter: 2, minutesAgo: 36 },
  { id: 'demo-b-003', serviceId: 'document-verification', seq: 3, visitorName: 'Kenji Takahashi (Demo)', status: 'waiting', type: 'appointment', appointmentTime: '10:30 AM', minutesAgo: 26 },
  { id: 'demo-b-004', serviceId: 'document-verification', seq: 4, visitorName: 'Rachel Kim (Demo)', status: 'paused', type: 'walk-in', counter: 1, minutesAgo: 19 },
  { id: 'demo-b-005', serviceId: 'document-verification', seq: 5, visitorName: 'Daniel Okonkwo (Demo)', status: 'waiting', type: 'walk-in', minutesAgo: 9 },

  // Customer Support (C): 1 completed, 1 serving, 1 waiting, 1 cancelled
  { id: 'demo-c-001', serviceId: 'customer-support', seq: 1, visitorName: 'Neha Verma (Demo)', status: 'completed', type: 'walk-in', counter: 1, durationMin: 5, minutesAgo: 70 },
  { id: 'demo-c-002', serviceId: 'customer-support', seq: 2, visitorName: 'Lucas Meyer (Demo)', status: 'serving', type: 'walk-in', counter: 2, minutesAgo: 15 },
  { id: 'demo-c-003', serviceId: 'customer-support', seq: 3, visitorName: 'Kavya Iyer (Demo)', status: 'cancelled', type: 'appointment', appointmentTime: '11:00 AM', minutesAgo: 48 },
];

export async function seedDemoEnvironment(adminUid: string): Promise<void> {
  const dateKey = formatDateKey();
  const batch = writeBatch(db);

  // 1. Service Centre
  batch.set(doc(db, 'centres', DEFAULT_CENTRE_ID), {
    centreId: DEFAULT_CENTRE_ID,
    centreName: 'CityCare Service Centre',
    address: '420 Harbour View Avenue, Downtown District',
    city: 'Metro City',
    phone: '+1 (555) 234-8900',
    operatingHours: 'Mon–Sat · 08:30 AM – 06:30 PM',
    slotDurationMin: 30,
    slotCapacity: 4,
    availableServices: DEMO_SERVICES.map((s) => s.serviceId),
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Services & Counters
  const serviceMap = new Map(DEMO_SERVICES.map((s) => [s.serviceId, s]));
  for (const svc of DEMO_SERVICES) {
    batch.set(doc(db, 'services', svc.serviceId), {
      ...svc,
      updatedAt: serverTimestamp(),
    });

    const tokensForSvc = DEMO_TOKEN_BLUEPRINTS.filter((t) => t.serviceId === svc.serviceId);
    const maxSeq = Math.max(...tokensForSvc.map((t) => t.seq), 0);
    const serving = tokensForSvc.find((t) => t.status === 'serving');

    batch.set(doc(db, 'counters', svc.serviceId), {
      serviceId: svc.serviceId,
      centreId: DEFAULT_CENTRE_ID,
      prefix: svc.prefix,
      dateKey,
      lastNumber: maxSeq,
      currentServingNumber: serving ? formatTokenNumber(svc.prefix, serving.seq) : '',
      currentServingTokenId: serving ? serving.id : '',
      updatedAt: serverTimestamp(),
    });
  }

  // 3. 15 Demo Tokens + PII-free QueueBoard entries
  for (const bp of DEMO_TOKEN_BLUEPRINTS) {
    const svc = serviceMap.get(bp.serviceId)!;
    const tokenNumber = formatTokenNumber(svc.prefix, bp.seq);
    const nowTs = Timestamp.fromDate(new Date(Date.now() - bp.minutesAgo * 60000));

    const tokenDoc: Record<string, unknown> = {
      tokenId: bp.id,
      tokenNumber,
      visitorId: `demo-visitor-${bp.seq}`,
      visitorName: bp.visitorName,
      centreId: DEFAULT_CENTRE_ID,
      serviceId: svc.serviceId,
      serviceName: svc.name,
      prefix: svc.prefix,
      seqNumber: bp.seq,
      dateKey,
      type: bp.type,
      status: bp.status,
      queuePosition: Math.max(0, bp.seq - 1),
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (bp.appointmentTime) {
      tokenDoc.appointmentDate = dateKey;
      tokenDoc.appointmentTime = bp.appointmentTime;
    }
    if (bp.counter) tokenDoc.counterNumber = bp.counter;
    if (bp.durationMin) tokenDoc.serviceDurationMinutes = bp.durationMin;
    if (bp.status === 'serving' || bp.status === 'completed' || bp.status === 'paused') {
      tokenDoc.calledAt = nowTs;
    }
    if (bp.status === 'completed') {
      tokenDoc.completedAt = nowTs;
    }

    const boardDoc: Record<string, unknown> = {
      tokenId: bp.id,
      tokenNumber,
      centreId: DEFAULT_CENTRE_ID,
      serviceId: svc.serviceId,
      serviceName: svc.name,
      prefix: svc.prefix,
      seqNumber: bp.seq,
      dateKey,
      status: bp.status,
      type: bp.type,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (bp.appointmentTime) boardDoc.appointmentTime = bp.appointmentTime;
    if (bp.counter) boardDoc.counterNumber = bp.counter;
    if (bp.durationMin) boardDoc.serviceDurationMinutes = bp.durationMin;
    if (bp.status === 'serving' || bp.status === 'completed' || bp.status === 'paused') {
      boardDoc.calledAt = nowTs;
    }
    if (bp.status === 'completed') {
      boardDoc.completedAt = nowTs;
    }

    batch.set(doc(db, 'tokens', bp.id), tokenDoc);
    batch.set(doc(db, 'queueBoard', bp.id), boardDoc);
  }

  // 4. Sample Appointments
  const sampleAppointments = [
    {
      appointmentId: 'demo-apt-001',
      visitorId: 'demo-visitor-1',
      visitorName: 'Priya Sharma (Demo)',
      serviceId: 'general-consultation',
      serviceName: 'General Consultation',
      appointmentDate: dateKey,
      appointmentTime: '09:00 AM',
      tokenId: 'demo-a-001',
      tokenNumber: 'A001',
      status: 'completed',
    },
    {
      appointmentId: 'demo-apt-002',
      visitorId: 'demo-visitor-3',
      visitorName: 'Ananya Patel (Demo)',
      serviceId: 'general-consultation',
      serviceName: 'General Consultation',
      appointmentDate: dateKey,
      appointmentTime: '09:30 AM',
      tokenId: 'demo-a-003',
      tokenNumber: 'A003',
      status: 'checked-in',
    },
    {
      appointmentId: 'demo-apt-003',
      visitorId: 'demo-visitor-5',
      visitorName: 'Meera Nair (Demo)',
      serviceId: 'general-consultation',
      serviceName: 'General Consultation',
      appointmentDate: dateKey,
      appointmentTime: '10:00 AM',
      tokenId: 'demo-a-005',
      tokenNumber: 'A005',
      status: 'confirmed',
    },
    {
      appointmentId: 'demo-apt-004',
      visitorId: 'demo-visitor-b3',
      visitorName: 'Kenji Takahashi (Demo)',
      serviceId: 'document-verification',
      serviceName: 'Document Verification',
      appointmentDate: dateKey,
      appointmentTime: '10:30 AM',
      tokenId: 'demo-b-003',
      tokenNumber: 'B003',
      status: 'confirmed',
    },
    {
      appointmentId: 'demo-apt-005',
      visitorId: 'demo-visitor-c3',
      visitorName: 'Kavya Iyer (Demo)',
      serviceId: 'customer-support',
      serviceName: 'Customer Support',
      appointmentDate: dateKey,
      appointmentTime: '11:00 AM',
      tokenId: 'demo-c-003',
      tokenNumber: 'C003',
      status: 'cancelled',
    },
    {
      appointmentId: 'demo-apt-006',
      visitorId: 'demo-visitor-next',
      visitorName: 'Thomas Grant (Demo)',
      serviceId: 'document-verification',
      serviceName: 'Document Verification',
      appointmentDate: formatDateKey(new Date(Date.now() + 86400000)),
      appointmentTime: '11:30 AM',
      status: 'confirmed',
    },
  ];

  for (const apt of sampleAppointments) {
    const timeKey = apt.appointmentTime.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    batch.set(doc(db, 'appointments', apt.appointmentId), {
      ...apt,
      centreId: DEFAULT_CENTRE_ID,
      slotKey: `${DEFAULT_CENTRE_ID}:${apt.serviceId}:${apt.appointmentDate}:${timeKey}`,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 5. 7-day Historical Daily Stats
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const presetTotals = [
    { v: 64, a: 28, c: 58, x: 4, n: 2, w: 18, s: 6.4, h: [3, 6, 9, 11, 8, 5, 7, 6, 4, 3, 2, 0] },
    { v: 78, a: 34, c: 71, x: 5, n: 2, w: 22, s: 6.1, h: [4, 7, 12, 14, 9, 6, 8, 7, 5, 3, 2, 1] },
    { v: 83, a: 39, c: 76, x: 4, n: 3, w: 24, s: 6.8, h: [5, 8, 13, 15, 10, 6, 8, 7, 5, 4, 2, 0] },
    { v: 71, a: 31, c: 65, x: 3, n: 3, w: 19, s: 5.9, h: [3, 7, 11, 12, 8, 5, 7, 6, 5, 4, 2, 1] },
    { v: 92, a: 45, c: 84, x: 5, n: 3, w: 26, s: 6.5, h: [6, 9, 14, 16, 11, 7, 9, 8, 5, 4, 2, 1] },
    { v: 69, a: 29, c: 62, x: 4, n: 3, w: 17, s: 5.7, h: [4, 6, 10, 12, 8, 5, 7, 6, 5, 3, 2, 1] },
    { v: 46, a: 21, c: 39, x: 3, n: 1, w: 15, s: 6.2, h: [3, 6, 9, 10, 6, 4, 3, 2, 2, 1, 0, 0] },
  ];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const key = formatDateKey(d);
    const stat = presetTotals[6 - i];
    batch.set(doc(db, 'dailyStats', key), {
      dateKey: key,
      label: `${dayNames[d.getDay()]} ${d.getDate()}`,
      totalVisitors: stat.v,
      totalAppointments: stat.a,
      completedTokens: stat.c,
      cancelledAppointments: stat.x,
      noShows: stat.n,
      avgWaitMin: stat.w,
      avgServiceMin: stat.s,
      hourlyCounts: stat.h,
      isDemo: true,
      updatedAt: serverTimestamp(),
    });
  }

  // 6. Sentinel Meta
  batch.set(doc(db, 'meta', 'demo'), {
    seeded: true,
    seededAt: serverTimestamp(),
    seededBy: adminUid,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo-seed');
  }
}

export async function resetDemoEnvironment(adminUid: string): Promise<void> {
  const collectionsToClean = ['tokens', 'queueBoard', 'appointments', 'dailyStats'];
  try {
    for (const colName of collectionsToClean) {
      const q = query(collection(db, colName), where('isDemo', '==', true));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'demo-reset');
  }

  await seedDemoEnvironment(adminUid);
}
