import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import type { ServiceCentre, TokenRecord } from '../types/queue';
import { formatTimestampDateTime } from '../lib/queueEngine';

interface TokenReceiptModalProps {
  token: TokenRecord | null;
  centre: ServiceCentre | null;
  peopleAhead: number;
  estimatedMinutes: number;
  onClose: () => void;
}

export function TokenReceiptModal({
  token,
  centre,
  peopleAhead,
  estimatedMinutes,
  onClose,
}: TokenReceiptModalProps) {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    const payload = JSON.stringify({
      system: 'QueueEase',
      tokenId: token.tokenId,
      tokenNumber: token.tokenNumber,
      serviceId: token.serviceId,
      date: token.dateKey,
    });
    QRCode.toDataURL(payload, {
      width: 200,
      margin: 1,
      color: { dark: '#0F1E36', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch((err) => console.error('QR code generation failed:', err));
    return () => {
      active = false;
    };
  }, [token]);

  if (!token) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Digital Token Receipt"
    >
      <div className="w-full max-w-sm bg-white dark:bg-[#0F1A2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 no-print">
          <h2 className="text-sm font-semibold text-[#0F1E36] dark:text-slate-100">
            Digital Token Pass
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded"
            aria-label="Close receipt"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 text-center bg-white text-[#0F1E36]">
          <p className="text-xs font-medium text-slate-500 tracking-wide">
            {centre?.centreName || 'CityCare Service Centre'}
          </p>
          <p className="mt-1 text-xs text-slate-500">{token.serviceName}</p>

          <div className="my-5 py-4 border-y border-dashed border-slate-300">
            <p className="text-xs text-slate-500 mb-1">Your Token Number</p>
            <p className="font-mono text-5xl font-semibold tracking-tight tabular-nums text-[#0F1E36]">
              {token.tokenNumber}
            </p>
          </div>

          <div className="flex justify-center my-4">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`QR code for token ${token.tokenNumber}`}
                className="w-40 h-40 border border-slate-200 rounded-lg p-1"
              />
            ) : (
              <div className="w-40 h-40 rounded-lg bg-slate-100 animate-pulse" />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-left text-xs mt-4 pt-4 border-t border-slate-200">
            <div>
              <span className="text-slate-500 block">Visit Type</span>
              <span className="font-medium capitalize">{token.type}</span>
            </div>
            <div>
              <span className="text-slate-500 block">People Ahead</span>
              <span className="font-mono font-medium tabular-nums">
                {token.status === 'waiting' ? peopleAhead : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Estimated Wait</span>
              <span className="font-mono font-medium tabular-nums">
                {token.status === 'waiting' ? `~${estimatedMinutes} min` : '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Issued At</span>
              <span className="font-medium">{formatTimestampDateTime(token.createdAt)}</span>
            </div>
          </div>

          {token.appointmentTime && (
            <p className="mt-3 text-xs text-slate-600">
              Appointment Slot: <span className="font-medium">{token.appointmentTime}</span>
            </p>
          )}
          <p className="mt-4 text-[11px] text-slate-400">
            Wait time is an estimate based on recently completed services, not a guaranteed time.
          </p>
        </div>

        <div className="flex items-center gap-3 px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1426] no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#0F1E36] text-white hover:bg-[#162B4D] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
