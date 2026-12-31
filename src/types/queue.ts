import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'visitor' | 'staff' | 'admin';

export type TokenStatus =
  | 'waiting'
  | 'serving'
  | 'paused'
  | 'skipped'
  | 'completed'
  | 'cancelled';

export type TokenType = 'walk-in' | 'appointment';

export type AppointmentStatus =
  | 'confirmed'
  | 'checked-in'
  | 'completed'
  | 'cancelled'
  | 'no-show';

export type NotificationType =
  | 'token_generated'
  | 'appointment_confirmed'
  | 'turn_approaching'
  | 'token_called'
  | 'token_cancelled'
  | 'info';

export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface RoleGrant {
  userId: string;
  email: string;
  name?: string;
  grantedAt: Timestamp;
}

export interface ServiceCentre {
  centreId: string;
  centreName: string;
  address: string;
  city?: string;
  phone?: string;
  operatingHours: string;
  slotDurationMin: number;
  slotCapacity: number;
  availableServices: string[];
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt: Timestamp;
}

export interface ServiceDepartment {
  serviceId: string;
  centreId: string;
  name: string;
  description?: string;
  prefix: string;
  avgDurationMin: number;
  counters: number;
  isActive: boolean;
  slotStartHour: number;
  slotEndHour: number;
  slotIntervalMin: number;
  imageUrl?: string;
  updatedAt: Timestamp;
}

export interface QueueCounter {
  serviceId: string;
  centreId: string;
  prefix: string;
  dateKey: string;
  lastNumber: number;
  currentServingNumber?: string;
  currentServingTokenId?: string;
  updatedAt: Timestamp;
}

export interface QueueBoardItem {
  tokenId: string;
  tokenNumber: string;
  centreId: string;
  serviceId: string;
  serviceName: string;
  prefix: string;
  seqNumber: number;
  dateKey: string;
  status: TokenStatus;
  type: TokenType;
  appointmentTime?: string;
  counterNumber?: number;
  serviceDurationMinutes?: number;
  isDemo: boolean;
  createdAt: Timestamp;
  calledAt?: Timestamp;
  completedAt?: Timestamp;
  updatedAt: Timestamp;
}

export interface TokenRecord {
  tokenId: string;
  tokenNumber: string;
  visitorId: string;
  visitorName: string;
  centreId: string;
  serviceId: string;
  serviceName: string;
  prefix: string;
  seqNumber: number;
  dateKey: string;
  type: TokenType;
  appointmentDate?: string;
  appointmentTime?: string;
  status: TokenStatus;
  queuePosition: number;
  counterNumber?: number;
  serviceDurationMinutes?: number;
  notes?: string;
  isDemo: boolean;
  createdAt: Timestamp;
  calledAt?: Timestamp;
  completedAt?: Timestamp;
  updatedAt: Timestamp;
}

export interface AppointmentRecord {
  appointmentId: string;
  visitorId: string;
  visitorName: string;
  centreId: string;
  serviceId: string;
  serviceName: string;
  appointmentDate: string;
  appointmentTime: string;
  slotKey: string;
  tokenId?: string;
  tokenNumber?: string;
  notes?: string;
  status: AppointmentStatus;
  isDemo: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface NotificationRecord {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  tokenNumber?: string;
  isRead: boolean;
  createdAt: Timestamp;
}

export interface DailyStat {
  dateKey: string;
  label: string;
  totalVisitors: number;
  totalAppointments: number;
  completedTokens: number;
  cancelledAppointments: number;
  noShows: number;
  avgWaitMin: number;
  avgServiceMin: number;
  hourlyCounts: number[];
  isDemo: boolean;
  updatedAt: Timestamp;
}

export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'staff-login'
  | 'display'
  | 'visitor-dashboard'
  | 'book-appointment'
  | 'generate-token'
  | 'live-tracking'
  | 'history'
  | 'notifications'
  | 'staff-dashboard'
  | 'queue-management'
  | 'analytics'
  | 'settings';
