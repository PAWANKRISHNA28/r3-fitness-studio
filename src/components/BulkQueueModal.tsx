import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ExternalLink,
  Layers,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EnrichedMember,
  MessageTemplates,
  TemplateType,
  WhatsAppConnectionState,
} from '../types/gym';
import {
  formatDaysBadgeText,
  formatDisplayDate,
  formatINR,
} from '../utils/dateAndStatus';
import { hydrateMessageTemplate } from '../utils/whatsapp';

interface BulkQueueModalProps {
  isOpen: boolean;
  onClose: () => void;
  urgentMembers?: EnrichedMember[];
  queueMembers?: EnrichedMember[];
  templates: MessageTemplates;
  upiId: string;
  onDispatchMember: (member: EnrichedMember, templateType: TemplateType) => void;
  mode?: 'urgent_reminders' | 'festival_broadcast';
  customTitle?: string;
  customSubtitle?: string;
  defaultTemplateType?: TemplateType;
  connection?: WhatsAppConnectionState;
}

export const BulkQueueModal: React.FC<BulkQueueModalProps> = ({
  isOpen,
  onClose,
  urgentMembers = [],
  queueMembers,
  templates,
  upiId,
  onDispatchMember,
  mode = 'urgent_reminders',
  customTitle,
  customSubtitle,
  defaultTemplateType,
  connection,
}) => {
  const [dispatchedIds, setDispatchedIds] = useState<Record<string, boolean>>(
    {}
  );
  const [templateOverrides, setTemplateOverrides] = useState<
    Record<string, TemplateType>
  >({});

  const targetMembers = queueMembers ?? urgentMembers;

  useEffect(() => {
    if (!isOpen) return;
    setDispatchedIds({});
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const sortedQueue = useMemo(() => {
    if (mode === 'festival_broadcast') {
      return [...targetMembers];
    }
    return [...targetMembers].sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [targetMembers, mode]);

  if (!isOpen) return null;

  const sentCount = sortedQueue.filter((m) => dispatchedIds[m.id]).length;
  const nextUnsent = sortedQueue.find((m) => !dispatchedIds[m.id]);

  const getTemplateForMember = (member: EnrichedMember): TemplateType => {
    if (templateOverrides[member.id]) return templateOverrides[member.id];
    if (defaultTemplateType) return defaultTemplateType;
    if (mode === 'festival_broadcast') return 'festival_event';
    return member.feeStatus === 'expired' ? 'overdue' : 'pre_expiry';
  };

  const handleSendOne = (member: EnrichedMember) => {
    const templateType = getTemplateForMember(member);
    onDispatchMember(member, templateType);
    setDispatchedIds((prev) => ({ ...prev, [member.id]: true }));
  };

  const handleSendNext = () => {
    if (!nextUnsent) return;
    handleSendOne(nextUnsent);
  };

  const isFestival = mode === 'festival_broadcast';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-queue-title"
    >
      <div
        className="relative z-10 flex max-h-[88dvh] w-[95vw] sm:max-w-3xl my-auto flex-col rounded-2xl border border-white/10 bg-[#0D0D0D]/95 shadow-[0_24px_80px_rgba(0,0,0,0.92)] backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#6D001A] bg-[#6D001A]/40 text-[#FF99AC]">
              {isFestival ? <Sparkles className="h-4 w-4" /> : <Layers className="h-4 w-4" />}
            </span>
            <div>
              <h3
                id="bulk-queue-title"
                className="font-display text-base font-bold text-white"
              >
                {customTitle || (isFestival ? 'Festivals & Events Broadcast Queue' : "Today's Expiries Reminder Queue")}
              </h3>
              <p className="text-xs text-[#A3A3A3]">
                {customSubtitle ||
                  (isFestival
                    ? '1-click personalized WhatsApp festival greetings'
                    : 'Direct fee & renewal outreach for members expiring today')}
                {' '}(
                <span className="font-mono-tabular text-white font-semibold">
                  {sentCount}/{sortedQueue.length}
                </span>{' '}
                dispatched this session)
              </p>
            </div>
            {connection?.isConnected && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 px-2.5 py-1 text-[11px] font-semibold text-[#25D366] shadow-[0_0_12px_rgba(37,211,102,0.15)]">
                <span className="h-2 w-2 rounded-full bg-[#25D366] shadow-[0_0_6px_#25D366] animate-pulse" />
                <span>
                  {connection.method === 'server_gateway' && connection.autoDirectSend
                    ? '⚡ Server Direct Gateway'
                    : 'WhatsApp Linked'}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {nextUnsent && (
              <button
                type="button"
                onClick={handleSendNext}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D001A] px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(109,0,26,0.45)] transition-all hover:bg-[#8A0021]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF99AC]" />
                <span>Dispatch Next ({nextUnsent.name.split(' ')[0]})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-[#A3A3A3] transition-colors hover:bg-[#141414] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Queue List */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {sortedQueue.length === 0 ? (
            <div className="rounded-2xl border border-[#262626] bg-[#141414] p-10 text-center">
              <p className="text-sm font-semibold text-white">
                {isFestival ? 'No members selected for broadcast' : 'Zero memberships expiring today'}
              </p>
              <p className="mt-1 text-xs text-[#A3A3A3]">
                {isFestival
                  ? 'Add members to your gym roster to broadcast festive greetings.'
                  : 'No gym members have memberships expiring on today’s date.'}
              </p>
            </div>
          ) : (
            sortedQueue.map((member) => {
              const templateType = getTemplateForMember(member);
              const templateText = templates[templateType] || '';
              const hydrated = hydrateMessageTemplate(
                templateText,
                member,
                upiId
              );
              const isSent = Boolean(dispatchedIds[member.id]);

              return (
                <div
                  key={member.id}
                  className={`rounded-xl border p-4 transition-all ${
                    isSent
                      ? 'border-[#262626] bg-[#0A0A0A] opacity-70'
                      : isFestival
                      ? 'border-white/10 bg-[#141414]/90'
                      : member.feeStatus === 'expired'
                      ? 'border-[#6D001A] bg-[#140509]'
                      : 'border-[#262626] bg-[#141414]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-semibold text-white">
                        {member.name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          member.feeStatus === 'expired'
                            ? 'border border-[#8A0021] bg-[#6D001A]/60 text-[#FF99AC]'
                            : member.feeStatus === 'expiring'
                            ? 'border border-amber-400/35 bg-amber-500/10 text-amber-200'
                            : 'border border-white/20 bg-white/5 text-white'
                        }`}
                      >
                        {formatDaysBadgeText(member.daysRemaining)}
                      </span>
                      <span className="font-mono-tabular text-xs text-[#A3A3A3]">
                        {member.planName} &middot; {formatINR(member.amount)}{' '}
                        &middot; Exp {formatDisplayDate(member.endDate)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Template for ${member.name}`}
                        value={templateType}
                        onChange={(e) =>
                          setTemplateOverrides((prev) => ({
                            ...prev,
                            [member.id]: e.target.value as TemplateType,
                          }))
                        }
                        className="rounded-lg border border-[#262626] bg-[#000000] px-2.5 py-1.5 text-[11px] text-white focus:border-[#6D001A] focus:outline-none"
                      >
                        <option value="festival_event">✨ Festival / Event</option>
                        <option value="birthday">🎂 Birthday Wish</option>
                        <option value="pre_expiry">⚠️ Expiring Today Notice</option>
                        <option value="overdue">Fees Overdue Notice</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => handleSendOne(member)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                          isSent
                            ? 'border border-[#262626] bg-[#141414] text-white hover:border-[#404040]'
                            : 'bg-[#6D001A] text-white hover:bg-[#8A0021]'
                        }`}
                      >
                        {isSent ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#FF99AC]" />
                            <span>Resend WA</span>
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" />
                            <span>Send WA</span>
                            <ExternalLink className="h-3 w-3 opacity-75" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <p className="mt-2.5 rounded-lg border border-[#262626] bg-[#000000] px-3 py-2 text-xs leading-relaxed text-[#A3A3A3]">
                    {hydrated}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
