import {
  CheckCircle2,
  Clock,
  PauseCircle,
  PlayCircle,
  SkipForward,
  XCircle,
} from 'lucide-react';
import type { AppointmentStatus, TokenStatus } from '../types/queue';

const TOKEN_META: Record<
  TokenStatus,
  { label: string; colorClass: string; Icon: typeof Clock }
> = {
  waiting: {
    label: 'Waiting',
    colorClass: 'text-amber-700 dark:text-amber-400',
    Icon: Clock,
  },
  serving: {
    label: 'Serving',
    colorClass: 'text-[#2563EB] dark:text-blue-400',
    Icon: PlayCircle,
  },
  paused: {
    label: 'Paused',
    colorClass: 'text-slate-600 dark:text-slate-400',
    Icon: PauseCircle,
  },
  skipped: {
    label: 'Skipped',
    colorClass: 'text-orange-700 dark:text-orange-400',
    Icon: SkipForward,
  },
  completed: {
    label: 'Completed',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
    Icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    colorClass: 'text-red-700 dark:text-red-400',
    Icon: XCircle,
  },
};

const APPT_META: Record<
  AppointmentStatus,
  { label: string; colorClass: string; Icon: typeof Clock }
> = {
  confirmed: {
    label: 'Confirmed',
    colorClass: 'text-[#2563EB] dark:text-blue-400',
    Icon: Clock,
  },
  'checked-in': {
    label: 'Checked In',
    colorClass: 'text-indigo-700 dark:text-indigo-400',
    Icon: PlayCircle,
  },
  completed: {
    label: 'Completed',
    colorClass: 'text-emerald-700 dark:text-emerald-400',
    Icon: CheckCircle2,
  },
  cancelled: {
    label: 'Cancelled',
    colorClass: 'text-red-700 dark:text-red-400',
    Icon: XCircle,
  },
  'no-show': {
    label: 'No Show',
    colorClass: 'text-orange-700 dark:text-orange-400',
    Icon: SkipForward,
  },
};

export function TokenStatusText({ status }: { status: TokenStatus }) {
  const meta = TOKEN_META[status] || TOKEN_META.waiting;
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}

export function AppointmentStatusText({ status }: { status: AppointmentStatus }) {
  const meta = APPT_META[status] || APPT_META.confirmed;
  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.colorClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}
