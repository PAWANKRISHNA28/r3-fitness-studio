import React, { useState } from 'react';
import {
  Cake,
  ExternalLink,
  Send,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { DEFAULT_TEMPLATES, FESTIVAL_PRESETS } from '../constants/plans';
import {
  EnrichedMember,
  MessageTemplates,
  TemplateType,
  WhatsAppConnectionState,
  WhatsAppDispatchMode,
} from '../types/gym';
import { hydrateMessageTemplate } from '../utils/whatsapp';

interface WhatsAppHubProps {
  templates: MessageTemplates;
  onUpdateTemplate: (type: TemplateType, value: string) => void;
  onResetTemplates?: () => void;
  upiId: string;
  onUpdateUpiId: (value: string) => void;
  members: EnrichedMember[];
  selectedMemberId: string;
  onSelectMemberId: (id: string) => void;
  onDispatchMember: (member: EnrichedMember, templateType: TemplateType) => void;
  onOpenBroadcastQueue?: (
    targetMembers: EnrichedMember[],
    templateType: TemplateType
  ) => void;
  connection?: WhatsAppConnectionState;
  onOpenConnectModal?: () => void;
  dispatchMode?: WhatsAppDispatchMode;
  onToggleDispatchMode?: (mode: WhatsAppDispatchMode) => void;
}

export const WhatsAppHub: React.FC<WhatsAppHubProps> = ({
  templates,
  onUpdateTemplate,
  upiId,
  onUpdateUpiId,
  members,
  selectedMemberId,
  onSelectMemberId,
  onDispatchMember,
  onOpenBroadcastQueue,
  connection,
  dispatchMode = 'desktop',
  onToggleDispatchMode,
}) => {
  const isDesktop = dispatchMode === 'desktop' || dispatchMode === 'app';
  const [activeTab, setActiveTab] = useState<TemplateType>('pre_expiry');
  const [festivalAudience, setFestivalAudience] = useState<'all' | 'active'>('all');
  const [selectedFestivalPresetId, setSelectedFestivalPresetId] = useState<string>('diwali');

  const previewMember =
    members.find((m) => m.id === selectedMemberId) || members[0];

  const activeTemplateText =
    templates[activeTab] || DEFAULT_TEMPLATES[activeTab] || '';
  const hydratedPreview = previewMember
    ? hydrateMessageTemplate(activeTemplateText, previewMember, upiId)
    : activeTemplateText;

  const activeMembersOnly = members.filter((m) => (m.status || 'Active') === 'Active');
  const targetFestivalMembers =
    festivalAudience === 'all' ? members : activeMembersOnly;

  const handleSelectPreset = (presetId: string) => {
    setSelectedFestivalPresetId(presetId);
    const preset = FESTIVAL_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      onUpdateTemplate('festival_event', preset.template);
    }
  };

  return (
    <aside className="flex flex-col rounded-2xl border border-white/10 bg-[#0D0D0D]/80 backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full transition-all ${
                connection?.isConnected
                  ? 'bg-[#25D366] shadow-[0_0_12px_#25D366] animate-pulse'
                  : 'bg-[#8A0021] shadow-[0_0_10px_#8A0021]'
              }`}
            />
            <h2 className="font-display text-base font-bold tracking-tight text-white">
              WhatsApp Dispatch Hub
            </h2>
            {connection?.isConnected && (
              <span className="font-mono-tabular rounded-full border border-[#25D366]/40 bg-[#25D366]/15 px-2 py-0.5 text-[9px] font-bold text-[#25D366]">
                LINKED
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[#A3A3A3]">
            Fee reminders, birthday wishes, festival broadcasts &amp; embedded UPI billing.
          </p>
        </div>
      </div>

      {/* Protocol Mode Toggle: WhatsApp Desktop (whatsapp://) vs Web WhatsApp (Single Window) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/5 bg-[#121212]/60 px-5 py-2.5">
        <div className="flex items-center gap-1.5 text-xs text-[#A3A3A3]">
          <span className="font-semibold text-white">Launcher:</span>
          <span className="text-[11px] text-[#A3A3A3]">
            {isDesktop
              ? 'WhatsApp Desktop App (0 Tabs)'
              : 'Web WhatsApp (Single Window)'}
          </span>
        </div>

        <div className="inline-flex rounded-lg border border-[#262626] bg-[#0A0A0A] p-0.5 text-xs shadow-inner">
          <button
            type="button"
            onClick={() => onToggleDispatchMode?.('desktop')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
              isDesktop
                ? 'bg-[#6D001A] text-white font-semibold shadow-[0_0_12px_rgba(109,0,26,0.6)]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
            title="Launch native WhatsApp Desktop directly (whatsapp:// protocol, 0 browser tabs)"
          >
            <span>Desktop</span>
            <span className="font-mono text-[10px] text-[#FF99AC] opacity-90">whatsapp://</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleDispatchMode?.('web_popup')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
              !isDesktop
                ? 'bg-[#6D001A] text-white font-semibold shadow-[0_0_12px_rgba(109,0,26,0.6)]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
            title="Open in a single dedicated Web WhatsApp window (r3_whatsapp_single_window, 0 duplicate tabs)"
          >
            <span>Web Window</span>
            <span className="font-mono text-[10px] text-[#25D366] opacity-90">Single</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-5">
        {/* Editable Gym UPI ID */}
        <div>
          <label
            htmlFor="gym-upi-input"
            className="mb-1.5 flex items-center justify-between text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
          >
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-[#FF99AC]" />
              Gym UPI ID
            </span>
            <span className="font-mono-tabular text-[10px] text-[#A3A3A3] normal-case">
              Injects into {'{upi}'}
            </span>
          </label>
          <input
            id="gym-upi-input"
            type="text"
            value={upiId}
            onChange={(e) => onUpdateUpiId(e.target.value)}
            placeholder="your-upi@bank"
            className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder-[#A3A3A3]/60 transition-colors focus:border-[#6D001A] focus:outline-none"
          />
        </div>

        {/* 4-Tab Template Selector */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#262626] bg-[#000000] p-1 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab('pre_expiry')}
            className={`rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
              activeTab === 'pre_expiry'
                ? 'bg-[#141414] text-white shadow-sm ring-1 ring-[#262626]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            Expiring Today
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('overdue')}
            className={`rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
              activeTab === 'overdue'
                ? 'bg-[#6D001A] text-white shadow-[0_0_16px_rgba(109,0,26,0.45)]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            Fees Overdue
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('birthday')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
              activeTab === 'birthday'
                ? 'bg-[#6D001A] text-white shadow-[0_0_16px_rgba(109,0,26,0.5)]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            <Cake className="h-3 w-3 text-[#FF99AC]" />
            <span>Birthday</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('festival_event')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] font-semibold transition-all ${
              activeTab === 'festival_event'
                ? 'bg-[#6D001A] text-white shadow-[0_0_16px_rgba(109,0,26,0.5)]'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            <Sparkles className="h-3 w-3 text-[#FF99AC]" />
            <span>Festivals</span>
          </button>
        </div>

        {/* Festival & Event Preset Selector & Broadcast Action */}
        {activeTab === 'festival_event' && (
          <div className="space-y-3">
            {/* Festival / Event Preset Chips */}
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                Select Festival / Occasion Preset
              </span>
              <div className="flex flex-wrap gap-1.5">
                {FESTIVAL_PRESETS.map((preset) => {
                  const isSelected = selectedFestivalPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                        isSelected
                          ? 'border-[#8A0021] bg-[#6D001A] text-white shadow-[0_0_12px_rgba(109,0,26,0.45)]'
                          : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:border-[#404040] hover:text-white'
                      }`}
                    >
                      <span>{preset.emoji}</span>
                      <span>{preset.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Broadcast Audience Scope & Action Box */}
            <div className="rounded-xl border border-[#8A0021]/50 bg-[#6D001A]/15 p-3.5 shadow-[0_0_20px_rgba(109,0,26,0.25)]">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-[0.12em] text-[#FF99AC] uppercase">
                  Broadcast Audience
                </span>
                <div className="inline-flex rounded-lg border border-[#262626] bg-[#000000] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setFestivalAudience('all')}
                    className={`rounded px-2.5 py-1 font-semibold transition-all ${
                      festivalAudience === 'all'
                        ? 'bg-[#141414] text-white ring-1 ring-white/10'
                        : 'text-[#A3A3A3] hover:text-white'
                    }`}
                  >
                    All ({members.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFestivalAudience('active')}
                    className={`rounded px-2.5 py-1 font-semibold transition-all ${
                      festivalAudience === 'active'
                        ? 'bg-[#141414] text-white ring-1 ring-white/10'
                        : 'text-[#A3A3A3] hover:text-white'
                    }`}
                  >
                    Active Only ({activeMembersOnly.length})
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onOpenBroadcastQueue?.(targetFestivalMembers, 'festival_event')
                }
                disabled={targetFestivalMembers.length === 0}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#6D001A] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_24px_rgba(109,0,26,0.6)] transition-all hover:bg-[#8A0021] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Sparkles className="h-4 w-4 text-[#FF99AC]" />
                <span>
                  Send Wish to {festivalAudience === 'all' ? 'All' : 'Active'} Members ({targetFestivalMembers.length})
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Template Textarea */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="template-editor"
              className="text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
            >
              {activeTab === 'pre_expiry'
                ? 'Expiring Today Renewal Body'
                : activeTab === 'overdue'
                ? 'Fees Overdue Reminder Body'
                : activeTab === 'birthday'
                ? 'Birthday Wish Body'
                : 'Festival / Event Wish Body'}
            </label>
            <span className="font-mono-tabular text-[10px] text-[#A3A3A3]">
              {activeTemplateText.length} chars
            </span>
          </div>
          <textarea
            id="template-editor"
            rows={4}
            value={activeTemplateText}
            onChange={(e) => onUpdateTemplate(activeTab, e.target.value)}
            placeholder={DEFAULT_TEMPLATES[activeTab]}
            className="w-full resize-none rounded-xl border border-[#262626] bg-[#141414] p-3 text-xs leading-relaxed text-white placeholder-[#A3A3A3]/60 transition-colors focus:border-[#6D001A] focus:outline-none"
          />
        </div>

        {/* Live Hydrated Preview */}
        {previewMember ? (
          <div className="rounded-xl border border-[#262626] bg-[#000000] p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-[#A3A3A3] uppercase">
                <Smartphone className="h-3.5 w-3.5 text-[#FF99AC]" />
                Live Payload Preview
              </span>
              <select
                aria-label="Select member for message preview"
                value={previewMember.id}
                onChange={(e) => onSelectMemberId(e.target.value)}
                className="max-w-[165px] truncate rounded-lg border border-[#262626] bg-[#141414] px-2 py-1 text-[11px] text-white focus:border-[#6D001A] focus:outline-none"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.isBirthdayToday ? '🎂' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl border border-[#262626] bg-[#141414] p-3 text-xs leading-relaxed text-white/95">
              {hydratedPreview}
            </div>

            <button
              type="button"
              onClick={() => onDispatchMember(previewMember, activeTab)}
              className="mt-3 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#6D001A] px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(109,0,26,0.4)] transition-all hover:bg-[#8A0021]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>
                {activeTab === 'birthday'
                  ? 'Send Birthday Wish to'
                  : activeTab === 'festival_event'
                  ? 'Send Festival Wish to'
                  : 'Send to'}{' '}
                {previewMember.name.split(' ')[0]} via WhatsApp
              </span>
              <ExternalLink className="h-3 w-3 opacity-80" />
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#262626] bg-[#000000] p-4 text-center">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] text-[#A3A3A3] uppercase">
              <Smartphone className="h-3.5 w-3.5 text-[#FF99AC]" />
              <span>Live Payload Preview</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#A3A3A3]">
              Add your first member to preview hydrated WhatsApp messages and
              dispatch fee reminders, birthday wishes, or festival greetings.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
