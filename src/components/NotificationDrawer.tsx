import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Info, X } from 'lucide-react';
import type { NotificationRecord } from '../types/queue';
import { formatTimestampDateTime, markAllNotificationsRead, markNotificationRead } from '../lib/queueEngine';

interface ProviderStatus {
  inApp: boolean;
  emailConfigured: boolean;
  smsConfigured: boolean;
  note: string;
}

interface NotificationDrawerProps {
  open: boolean;
  notifications: NotificationRecord[];
  onClose: () => void;
}

export function NotificationDrawer({ open, notifications, onClose }: NotificationDrawerProps) {
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/notifications/provider-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setProviderStatus(data);
      })
      .catch(() => {
        // Silently ignore optional status check failure
      });
  }, [open]);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]">
      <div className="w-full max-w-md h-full bg-white dark:bg-[#0F1A2E] border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
            <h2 className="text-base font-semibold text-[#0F1E36] dark:text-slate-100">
              Notifications
            </h2>
            {unreadCount > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                · {unreadCount} unread
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(notifications)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline px-2 py-1 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded"
              aria-label="Close notifications"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {providerStatus && (
          <div className="px-6 py-3 bg-[#F7F9FC] dark:bg-[#0B1426] border-b border-slate-200 dark:border-slate-800 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {providerStatus.note}
            </p>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {notifications.length === 0 ? (
            <div className="p-10 text-center">
              <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No notifications yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Updates appear here when your token is generated, approaching, or called.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.notificationId}
                type="button"
                onClick={() => {
                  if (!n.isRead) markNotificationRead(n.notificationId);
                }}
                className={`w-full text-left px-6 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                  !n.isRead ? 'bg-[#E8F0FE]/45 dark:bg-blue-950/20' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm font-semibold text-[#0F1E36] dark:text-slate-100">
                    {n.title}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {formatTimestampDateTime(n.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {n.message}
                </p>
                {n.tokenNumber && (
                  <p className="mt-1.5 text-[11px] font-mono text-[#2563EB] dark:text-blue-400">
                    Token {n.tokenNumber}{!n.isRead ? ' · Unread' : ''}
                  </p>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
