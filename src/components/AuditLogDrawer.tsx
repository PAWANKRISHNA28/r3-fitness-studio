import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { History, Trash2, X } from 'lucide-react';
import { AuditLogEntry } from '../types/gym';
import { formatINR } from '../utils/dateAndStatus';

interface AuditLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  logs: AuditLogEntry[];
  onClearLogs: () => void;
}

export const AuditLogDrawer: React.FC<AuditLogDrawerProps> = ({
  isOpen,
  onClose,
  logs,
  onClearLogs,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex justify-end overflow-hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-drawer-title"
    >
      <div
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0D0D0D]/95 shadow-[-24px_0_80px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#262626] bg-[#141414] text-white">
              <History className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="audit-drawer-title"
                className="font-display text-base font-bold text-white"
              >
                Sent Reminder Audit Log
              </h3>
              <p className="text-xs text-[#A3A3A3]">
                Persisted locally &middot; {logs.length} total dispatches
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {logs.length > 0 && (
              <button
                type="button"
                onClick={onClearLogs}
                title="Clear audit log"
                className="inline-flex items-center gap-1 rounded-lg border border-[#262626] bg-[#141414] px-2.5 py-1.5 text-[11px] font-medium text-[#A3A3A3] transition-colors hover:border-[#6D001A] hover:text-[#FF99AC]"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-lg p-1.5 text-[#A3A3A3] hover:bg-[#141414] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {logs.length === 0 ? (
            <div className="rounded-xl border border-[#262626] bg-[#141414] p-8 text-center">
              <p className="text-sm font-semibold text-white">
                No WhatsApp reminders sent yet
              </p>
              <p className="mt-1 text-xs text-[#A3A3A3]">
                Every WhatsApp fee reminder sent from the roster table, dispatch
                hub, or bulk queue is logged here with its timestamp.
              </p>
            </div>
          ) : (
            logs.map((entry) => {
              const dt = new Date(entry.timestamp);
              const formattedTime = dt.toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <article
                  key={entry.id}
                  className="rounded-xl border border-[#262626] bg-[#141414] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {entry.memberName}
                        </span>
                      </div>
                      <div className="font-mono-tabular mt-0.5 text-[11px] text-[#A3A3A3]">
                        {entry.phone} &middot; {formatINR(entry.amount)}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        entry.templateType === 'auto_email_receipt'
                          ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-[0_0_10px_rgba(56,189,248,0.2)]'
                          : entry.templateType === 'email_receipt'
                          ? 'border border-sky-400/40 bg-sky-500/15 text-sky-300'
                          : entry.templateType === 'payment_receipt'
                          ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : entry.templateType === 'overdue'
                          ? 'border border-[#8A0021] bg-[#6D001A]/60 text-[#FF99AC]'
                          : entry.templateType === 'birthday'
                          ? 'border border-[#8A0021] bg-[#6D001A]/40 text-[#FF99AC]'
                          : entry.templateType === 'festival_event'
                          ? 'border border-amber-400/35 bg-amber-500/10 text-amber-200'
                          : 'border border-white/20 bg-white/5 text-white'
                      }`}
                    >
                      {entry.templateType === 'auto_email_receipt'
                        ? 'Auto Email Receipt'
                        : entry.templateType === 'email_receipt'
                        ? 'Email Receipt'
                        : entry.templateType === 'payment_receipt'
                        ? 'Payment Receipt'
                        : entry.templateType === 'overdue'
                        ? 'Fees Overdue'
                        : entry.templateType === 'birthday'
                        ? 'Birthday Wish'
                        : entry.templateType === 'festival_event'
                        ? 'Festival Wish'
                        : 'Expiring Today'}
                    </span>
                  </div>

                  <p className="mt-2.5 rounded-lg border border-[#262626] bg-[#000000] p-2.5 text-xs leading-relaxed text-[#A3A3A3]">
                    {entry.message}
                  </p>

                  <div className="font-mono-tabular mt-2 flex items-center justify-between text-[10px] text-[#A3A3A3]/80">
                    <span>UPI: {entry.upiId || 'Not set'}</span>
                    <span>{formattedTime}</span>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

