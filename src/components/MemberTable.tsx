import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Cake,
  Edit3,
  MessageSquareShare,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { EnrichedMember, FilterKey } from '../types/gym';
import {
  formatDaysBadgeText,
  formatDisplayDate,
  formatINR,
} from '../utils/dateAndStatus';

interface MemberTableProps {
  members: EnrichedMember[];
  totalCounts: {
    all: number;
    memberActive?: number;
    memberInactive?: number;
    expiringToday?: number;
    expiring: number;
    expired: number;
    active: number;
    dues: number;
    birthday?: number;
    male?: number;
    female?: number;
  };
  searchQuery: string;
  onSearchChange: (value: string) => void;
  activeFilter: FilterKey;
  onSelectFilter: (filter: FilterKey) => void;
  onToggleMemberStatus?: (member: EnrichedMember) => void;
  onQuickWhatsApp: (member: EnrichedMember) => void;
  onSendBirthdayWish: (member: EnrichedMember) => void;
  onSendFestivalWish?: (member: EnrichedMember) => void;
  onOpenRenew: (member: EnrichedMember) => void;
  onViewReceipt: (member: EnrichedMember) => void;
  selectedPreviewMemberId: string;
  onSelectPreviewMember: (memberId: string) => void;
  onOpenAddMember: () => void;
  onEditMember: (member: EnrichedMember) => void;
  onDeleteMember: (memberId: string, memberName: string) => void;
}

const FILTER_PILLS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'status_active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
  { key: 'expiring_today', label: 'Expiring Today' },
  { key: 'expiring', label: 'Renewal Due Soon' },
  { key: 'expired', label: 'Fees Overdue' },
  { key: 'active', label: 'Fees Paid' },
  { key: 'male', label: 'Male' },
  { key: 'female', label: 'Female' },
];

export const MemberTable: React.FC<MemberTableProps> = ({
  members,
  totalCounts,
  searchQuery,
  onSearchChange,
  activeFilter,
  onSelectFilter,
  onToggleMemberStatus,
  onQuickWhatsApp,
  onSendBirthdayWish,
  onSendFestivalWish,
  onOpenRenew,
  onViewReceipt,
  selectedPreviewMemberId,
  onSelectPreviewMember,
  onOpenAddMember,
  onEditMember,
  onDeleteMember,
}) => {
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const birthdayCount = totalCounts.birthday ?? 0;

  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-[#0D0D0D]/80 backdrop-blur-xl">
      {/* Toolbar / Search & Filter Section */}
      <div className="flex flex-col gap-3.5 border-b border-white/10 p-4 sm:p-5">
        {/* Full-Width Search Input */}
        <div className="relative w-full">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A3A3A3]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search member name or phone number..."
            className="w-full rounded-xl border border-[#262626] bg-[#141414] py-2.5 sm:py-3 pr-24 pl-10 text-sm text-white placeholder-[#A3A3A3]/70 transition-all focus:border-[#6D001A] focus:bg-[#18040A]/40 focus:shadow-[0_0_20px_rgba(109,0,26,0.35)] focus:outline-none"
          />
          {searchQuery && (
            <div className="absolute top-1/2 right-2.5 -translate-y-1/2 flex items-center gap-1.5">
              <span className="font-mono-tabular rounded-md border border-white/10 bg-black/50 px-2 py-0.5 text-[11px] text-[#A3A3A3]">
                {members.length} {members.length === 1 ? 'match' : 'matches'}
              </span>
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="rounded-lg p-1 text-[#A3A3A3] transition-colors hover:bg-[#262626] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Dedicated Filter Pills Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap flex-nowrap w-full pt-0.5">
          {FILTER_PILLS.map((pill) => {
            const isSelected = activeFilter === pill.key;
            let count = 0;
            if (pill.key === 'all') count = totalCounts.all;
            else if (pill.key === 'status_active') count = totalCounts.memberActive ?? 0;
            else if (pill.key === 'inactive') count = totalCounts.memberInactive ?? 0;
            else if (pill.key === 'expiring_today') count = totalCounts.expiringToday ?? 0;
            else if (pill.key === 'expiring') count = totalCounts.expiring;
            else if (pill.key === 'expired') count = totalCounts.expired;
            else if (pill.key === 'active') count = totalCounts.active;
            else if (pill.key === 'male') count = totalCounts.male ?? 0;
            else if (pill.key === 'female') count = totalCounts.female ?? 0;

            const isExpiringTodayPill = pill.key === 'expiring_today';
            const isExpiredPill = pill.key === 'expired';

            return (
              <button
                key={pill.key}
                type="button"
                onClick={() =>
                  onSelectFilter(
                    isExpiringTodayPill && activeFilter === 'expiring_today'
                      ? 'all'
                      : pill.key
                  )
                }
                className={`shrink-0 whitespace-nowrap min-h-[36px] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                  isSelected
                    ? isExpiringTodayPill
                      ? 'border-[#FF99AC] bg-[#6D001A] text-white shadow-[0_0_18px_rgba(109,0,26,0.6)] font-semibold'
                      : isExpiredPill
                      ? 'border-[#8A0021] bg-[#6D001A] text-white shadow-[0_0_16px_rgba(109,0,26,0.45)]'
                      : 'border-white bg-white text-black font-semibold'
                    : isExpiringTodayPill && count > 0
                    ? 'border-[#8A0021] bg-[#6D001A]/35 text-[#FF99AC] shadow-[0_0_12px_rgba(109,0,26,0.3)] hover:border-[#FF99AC] hover:bg-[#6D001A]/55 hover:text-white'
                    : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:border-[#404040] hover:text-white'
                }`}
              >
                {isExpiringTodayPill && (
                  <AlertTriangle
                    className={`h-3 w-3 ${
                      isSelected || count > 0 ? 'text-[#FF99AC]' : 'text-[#A3A3A3]'
                    }`}
                  />
                )}
                <span>{pill.label}</span>
                <span
                  className={`font-mono-tabular rounded-full px-1.5 py-0.2 text-[10px] ${
                    isSelected
                      ? isExpiringTodayPill || isExpiredPill
                        ? 'bg-black/35 text-[#FF99AC]'
                        : 'bg-black/15 text-black'
                      : isExpiringTodayPill && count > 0
                      ? 'bg-[#6D001A] text-[#FF99AC]'
                      : 'bg-[#0D0D0D] text-[#A3A3A3]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {/* Birthday Filter Pill */}
          <button
            type="button"
            onClick={() => onSelectFilter(activeFilter === 'birthday' ? 'all' : 'birthday')}
            className={`shrink-0 whitespace-nowrap min-h-[36px] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
              activeFilter === 'birthday'
                ? 'border-[#8A0021] bg-[#6D001A] text-white shadow-[0_0_16px_rgba(109,0,26,0.5)]'
                : birthdayCount > 0
                ? 'border-[#6D001A]/60 bg-[#6D001A]/20 text-[#FF99AC] hover:border-[#8A0021] hover:text-white'
                : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:border-[#404040] hover:text-white'
            }`}
          >
            <Cake className="h-3 w-3 text-[#FF99AC]" />
            <span>Birthdays</span>
            <span
              className={`font-mono-tabular rounded-full px-1.5 py-0.2 text-[10px] ${
                activeFilter === 'birthday'
                  ? 'bg-black/30 text-white'
                  : 'bg-[#0D0D0D] text-[#A3A3A3]'
              }`}
            >
              {birthdayCount}
            </span>
          </button>

          {activeFilter === 'dues' && (
            <button
              type="button"
              onClick={() => onSelectFilter('all')}
              className="shrink-0 whitespace-nowrap min-h-[36px] inline-flex items-center gap-1.5 rounded-full border border-[#8A0021] bg-[#6D001A]/80 px-3 py-1.5 text-xs font-medium text-[#FF99AC]"
            >
              <span>Pending Dues ({totalCounts.dues})</span>
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-white/10 bg-[#0A0A0A]/75 text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
              <th className="px-5 py-3.5">Member</th>
              <th className="px-3.5 py-3.5">Status</th>
              <th className="px-3.5 py-3.5">Gender</th>
              <th className="px-4 py-3.5">Plan Tier</th>
              <th className="px-4 py-3.5">Validity Window</th>
              <th className="px-4 py-3.5">Fee &amp; Renewal Status</th>
              <th className="px-4 py-3.5 text-right">Fee</th>
              <th className="px-5 py-3.5 text-right">Quick Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {members.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-16 text-center">
                  {totalCounts.all === 0 ? (
                    <div className="mx-auto flex max-w-md flex-col items-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#6D001A] bg-[#6D001A]/25 text-[#FF99AC] shadow-[0_0_24px_rgba(109,0,26,0.3)]">
                        <Users className="h-5 w-5" />
                      </span>
                      <p className="font-display mt-4 text-base font-bold text-white">
                        No members added yet
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#A3A3A3]">
                        Start building your R3 Fitness Studio roster to monitor
                        membership validity, monthly revenue, and automated
                        WhatsApp fee reminders.
                      </p>
                      <button
                        type="button"
                        onClick={onOpenAddMember}
                        className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#6D001A] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(109,0,26,0.45)] transition-all hover:bg-[#8A0021]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add First Member</span>
                      </button>
                    </div>
                  ) : (
                    <div className="mx-auto max-w-sm">
                      <p className="text-sm font-medium text-white">
                        No matching members in this view
                      </p>
                      <p className="mt-1 text-xs text-[#A3A3A3]">
                        Adjust your search query or reset the active status
                        filter to view the full roster.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          onSearchChange('');
                          onSelectFilter('all');
                        }}
                        className="mt-4 rounded-lg border border-[#262626] bg-[#141414] px-3.5 py-1.5 text-xs font-medium text-white hover:border-[#6D001A] hover:bg-[#6D001A]"
                      >
                        Reset Filters
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              members.map((member) => {
                const isPreviewSelected =
                  member.id === selectedPreviewMemberId;

                return (
                  <tr
                    key={member.id}
                    className={`group transition-colors ${
                      member.status === 'Inactive'
                        ? 'opacity-70 bg-zinc-950/40 hover:bg-zinc-900/60'
                        : member.daysRemaining === 0
                        ? 'bg-[#6D001A]/20 hover:bg-[#6D001A]/30'
                        : member.isBirthdayToday
                        ? 'bg-[#6D001A]/10 hover:bg-[#6D001A]/20'
                        : isPreviewSelected
                        ? 'bg-[#141414]/90'
                        : 'hover:bg-[#141414]'
                    }`}
                  >
                    {/* Member Name / ID / Phone / Birthday */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectPreviewMember(member.id)}
                          title="Preview member in WhatsApp Dispatch Hub"
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                            member.status === 'Inactive'
                              ? 'border-zinc-700 bg-zinc-800 text-zinc-400'
                              : member.daysRemaining === 0
                              ? 'border-[#FF99AC] bg-[#6D001A] text-white shadow-[0_0_14px_rgba(109,0,26,0.7)]'
                              : member.isBirthdayToday
                              ? 'border-[#8A0021] bg-[#6D001A] text-white shadow-[0_0_12px_rgba(109,0,26,0.6)]'
                              : member.feeStatus === 'expired'
                              ? 'border-[#6D001A] bg-[#6D001A]/35 text-[#FF99AC]'
                              : isPreviewSelected
                              ? 'border-white bg-white text-black'
                              : 'border-[#262626] bg-[#141414] text-white group-hover:border-[#404040]'
                          }`}
                        >
                          {member.name
                            .split(' ')
                            .map((n) => n[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-white">
                              {member.name}
                            </span>
                            {member.daysRemaining === 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#FF99AC] bg-[#6D001A] px-2 py-0.5 text-[10px] font-bold text-white shadow-[0_0_12px_rgba(109,0,26,0.6)] animate-pulse">
                                ⚠️ Expires Today
                              </span>
                            )}
                            {member.isBirthdayToday && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[#8A0021] bg-[#6D001A] px-2 py-0.5 text-[10px] font-bold text-white shadow-[0_0_12px_rgba(109,0,26,0.6)] animate-pulse">
                                🎂 Birthday Today
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tabular mt-0.5 flex items-center gap-2 text-xs text-[#A3A3A3]">
                            <span>{member.phone}</span>
                            {member.dob && (
                              <span className="text-[11px] text-[#A3A3A3]/70">
                                &middot; DOB: {formatDisplayDate(member.dob)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 1-Click Status Pill / Toggle */}
                    <td className="px-3.5 py-3.5">
                      <button
                        type="button"
                        onClick={() => onToggleMemberStatus?.(member)}
                        title={`Click to mark as ${member.status === 'Inactive' ? 'Active (Regular)' : 'Inactive (Stopped / Left)'}`}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                          member.status === 'Active'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 shadow-[0_0_10px_rgba(16,185,129,0.2)]'
                            : 'border-zinc-700 bg-zinc-800/80 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            member.status === 'Active'
                              ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                              : 'bg-zinc-500'
                          }`}
                        />
                        <span>{member.status === 'Active' ? 'Active' : 'Inactive'}</span>
                      </button>
                    </td>

                    {/* Gender */}
                    <td className="px-3.5 py-3.5">
                      {(() => {
                        const gender = member.gender || 'Male';
                        if (gender === 'Female') {
                          return (
                            <span className="inline-flex items-center rounded-full border border-[#FF99AC]/30 bg-[#6D001A]/35 px-2.5 py-0.5 text-[11px] font-medium text-[#FF99AC]">
                              Female
                            </span>
                          );
                        }
                        if (gender === 'Other') {
                          return (
                            <span className="inline-flex items-center rounded-full border border-purple-500/30 bg-purple-500/15 px-2.5 py-0.5 text-[11px] font-medium text-purple-300">
                              Other
                            </span>
                          );
                        }
                        return (
                          <span className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-300">
                            Male
                          </span>
                        );
                      })()}
                    </td>

                    {/* Plan Tier */}
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center rounded-md border border-[#262626] bg-[#141414] px-2.5 py-1 text-xs font-medium text-white">
                        {member.planName}
                      </span>
                    </td>

                    {/* Validity Window */}
                    <td className="px-4 py-3.5">
                      <div className="font-mono-tabular text-xs text-white">
                        {formatDisplayDate(member.endDate)}
                      </div>
                      <div className="font-mono-tabular mt-0.5 text-[11px] text-[#A3A3A3]">
                        Started {formatDisplayDate(member.startDate)}
                      </div>
                    </td>

                    {/* Fee & Renewal Status Badge */}
                    <td className="px-4 py-3.5">
                      {member.status === 'Inactive' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-1 text-xs font-medium text-zinc-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                          <span>Membership Paused / Left</span>
                        </span>
                      ) : member.daysRemaining === 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF99AC] bg-[#6D001A] px-2.5 py-1 text-xs font-bold text-white shadow-[0_0_16px_rgba(109,0,26,0.6)] animate-pulse">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#FF99AC]" />
                          <span>Expires Today</span>
                          <span className="font-mono-tabular text-[#FF99AC]">
                            &middot; 0d left
                          </span>
                        </span>
                      ) : member.feeStatus === 'expiring' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                          <span>Renewal Due Soon</span>
                          <span className="font-mono-tabular text-amber-200/80">
                            &middot; {formatDaysBadgeText(member.daysRemaining)}
                          </span>
                        </span>
                      ) : member.feeStatus === 'expired' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8A0021] bg-[#6D001A]/60 px-2.5 py-1 text-xs font-semibold text-[#FF99AC] shadow-[0_0_14px_rgba(109,0,26,0.35)]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#FF99AC]" />
                          <span>Fees Overdue</span>
                          <span className="font-mono-tabular">
                            &middot; {formatDaysBadgeText(member.daysRemaining)}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-medium text-white">
                          <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          <span>Fees Paid / Active</span>
                          <span className="font-mono-tabular text-[#A3A3A3]">
                            &middot; {formatDaysBadgeText(member.daysRemaining)}
                          </span>
                        </span>
                      )}
                    </td>

                    {/* Fee */}
                    <td className="font-mono-tabular px-4 py-3.5 text-right text-sm font-semibold text-white">
                      {formatINR(member.amount)}
                    </td>

                    {/* Quick Actions */}
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {/* Direct Birthday Wish Button */}
                        {member.isBirthdayToday && (
                          <button
                            type="button"
                            onClick={() => onSendBirthdayWish(member)}
                            title={`Send WhatsApp birthday wish to ${member.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#8A0021] bg-[#6D001A] px-2.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_14px_rgba(109,0,26,0.6)] transition-all hover:bg-[#8A0021]"
                          >
                            <span>🎂</span>
                            <span>Wish</span>
                          </button>
                        )}

                        {/* Direct Festival / Event Wish Button */}
                        {onSendFestivalWish && (
                          <button
                            type="button"
                            onClick={() => onSendFestivalWish(member)}
                            title={`Send active Festival / Event WhatsApp wish to ${member.name}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#262626] bg-[#141414] px-2 py-1.5 text-xs font-medium text-[#A3A3A3] transition-colors hover:border-[#6D001A] hover:bg-[#6D001A]/35 hover:text-white"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[#FF99AC]" />
                            <span className="hidden xl:inline text-[11px]">Event</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onQuickWhatsApp(member)}
                          title="Send WhatsApp reminder & log dispatch"
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all ${
                            member.status === 'Active' &&
                            (member.feeStatus === 'expired' ||
                              member.feeStatus === 'expiring')
                              ? 'border-[#6D001A] bg-[#6D001A]/35 text-[#FF99AC] hover:border-[#8A0021] hover:bg-[#8A0021] hover:text-white'
                              : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:border-[#404040] hover:text-white'
                          }`}
                        >
                          <MessageSquareShare className="h-3.5 w-3.5" />
                          <span>Remind</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenRenew(member)}
                          title="Renew membership validity"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-black transition-all hover:bg-[#E5E5E5]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>Renew</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onViewReceipt(member)}
                          title="View or resend latest payment receipt"
                          aria-label={`View payment receipt for ${member.name}`}
                          className="inline-flex items-center rounded-lg border border-[#262626] bg-[#141414] p-1.5 text-xs text-emerald-300 transition-colors hover:border-emerald-400/50 hover:bg-emerald-500/15 hover:text-emerald-200"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditMember(member)}
                          title="Edit member details (auto-syncs to Excel)"
                          className="inline-flex items-center rounded-lg border border-[#262626] bg-[#141414] p-1.5 text-xs text-[#A3A3A3] transition-colors hover:border-white/20 hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ id: member.id, name: member.name })}
                          title="Delete member from roster"
                          className="inline-flex items-center rounded-lg border border-[#262626] bg-[#141414] p-1.5 text-xs text-[#A3A3A3] transition-colors hover:border-red-500/40 hover:bg-red-950/30 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Member Cards (< 768px) */}
      <div className="block md:hidden p-3.5 space-y-3">
        {members.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#141414]/60 p-6 text-center">
            {totalCounts.all === 0 ? (
              <div className="flex flex-col items-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#6D001A] bg-[#6D001A]/25 text-[#FF99AC] shadow-[0_0_24px_rgba(109,0,26,0.3)]">
                  <Users className="h-5 w-5" />
                </span>
                <p className="font-display mt-4 text-base font-bold text-white">
                  No members added yet
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A3A3A3]">
                  Start building your R3 Fitness Studio roster to monitor validity, revenue, and dispatch automated WhatsApp fee reminders.
                </p>
                <button
                  type="button"
                  onClick={onOpenAddMember}
                  className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#6D001A] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(109,0,26,0.45)] transition-all hover:bg-[#8A0021]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add First Member</span>
                </button>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-white">No matching members in this view</p>
                <p className="mt-1 text-xs text-[#A3A3A3]">Adjust your search query or reset filters to view all members.</p>
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSelectFilter('all');
                  }}
                  className="mt-3.5 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#262626] bg-[#141414] px-4 py-2 text-xs font-medium text-white hover:border-[#6D001A] hover:bg-[#6D001A]"
                >
                  Reset Filters
                </button>
              </div>
            )}
          </div>
        ) : (
          members.map((member) => {
            const isPreviewSelected = member.id === selectedPreviewMemberId;

            return (
              <div
                key={member.id}
                className={`rounded-2xl border p-4 transition-all ${
                  member.status === 'Inactive'
                    ? 'opacity-75 border-zinc-800 bg-[#0A0A0C]/90'
                    : member.daysRemaining === 0
                    ? 'border-[#FF99AC]/50 bg-[#6D001A]/25 shadow-[0_0_18px_rgba(109,0,26,0.35)]'
                    : member.isBirthdayToday
                    ? 'border-[#8A0021] bg-[#6D001A]/15 shadow-[0_0_14px_rgba(109,0,26,0.25)]'
                    : isPreviewSelected
                    ? 'border-white/30 bg-[#141414]'
                    : 'border-white/10 bg-[#0D0D0D]/90'
                }`}
              >
                {/* Top: Avatar, Name, Phone & Fee */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectPreviewMember(member.id)}
                      title="Select member for preview in WhatsApp Hub"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                        member.daysRemaining === 0
                          ? 'border-[#FF99AC] bg-[#6D001A] text-white shadow-[0_0_12px_rgba(109,0,26,0.8)]'
                          : member.isBirthdayToday
                          ? 'border-[#8A0021] bg-[#6D001A] text-white'
                          : isPreviewSelected
                          ? 'border-white bg-white text-black'
                          : 'border-[#262626] bg-[#141414] text-white'
                      }`}
                    >
                      {member.name
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="font-semibold text-sm text-white truncate">
                          {member.name}
                        </h4>
                        {(() => {
                          const gender = member.gender || 'Male';
                          if (gender === 'Female') {
                            return (
                              <span className="inline-flex items-center rounded-full border border-[#FF99AC]/30 bg-[#6D001A]/35 px-2 py-0.5 text-[10px] font-medium text-[#FF99AC]">
                                Female
                              </span>
                            );
                          }
                          if (gender === 'Other') {
                            return (
                              <span className="inline-flex items-center rounded-full border border-purple-500/30 bg-purple-500/15 px-2 py-0.5 text-[10px] font-medium text-purple-300">
                                Other
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-300">
                              Male
                            </span>
                          );
                        })()}
                        <button
                          type="button"
                          onClick={() => onToggleMemberStatus?.(member)}
                          title={`Click to mark as ${member.status === 'Inactive' ? 'Active (Regular)' : 'Inactive (Stopped / Left)'}`}
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-all cursor-pointer ${
                            member.status === 'Active'
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              : 'border-zinc-700 bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              member.status === 'Active' ? 'bg-emerald-400' : 'bg-zinc-500'
                            }`}
                          />
                          <span>{member.status === 'Active' ? 'Active' : 'Inactive'}</span>
                        </button>
                      </div>
                      <p className="font-mono-tabular text-xs text-[#A3A3A3] mt-0.5">
                        {member.phone}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular text-base font-bold text-white">
                      {formatINR(member.amount)}
                    </div>
                    <span className="inline-flex items-center rounded-md border border-[#262626] bg-[#141414] px-2 py-0.5 text-[10px] text-[#A3A3A3]">
                      {member.planName}
                    </span>
                  </div>
                </div>

                {/* Badges / Validity Row */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2.5">
                  <div className="text-xs text-[#A3A3A3]">
                    <span>Valid until: </span>
                    <strong className="font-mono-tabular text-white font-semibold">
                      {formatDisplayDate(member.endDate)}
                    </strong>
                    {member.dob && (
                      <span className="ml-2 text-[#A3A3A3]/70 font-mono-tabular">
                        &middot; DOB: {formatDisplayDate(member.dob)}
                      </span>
                    )}
                  </div>

                  {/* Status Badge */}
                  {member.status === 'Inactive' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800/80 px-2.5 py-0.5 text-[10px] font-medium text-zinc-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                      <span>Paused / Left</span>
                    </span>
                  ) : member.daysRemaining === 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF99AC] bg-[#6D001A] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-[0_0_12px_rgba(109,0,26,0.6)] animate-pulse">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF99AC]" />
                      <span>Expires Today</span>
                    </span>
                  ) : member.feeStatus === 'expiring' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-medium text-amber-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                      <span>Due Soon ({formatDaysBadgeText(member.daysRemaining)})</span>
                    </span>
                  ) : member.feeStatus === 'expired' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8A0021] bg-[#6D001A]/60 px-2.5 py-0.5 text-[10px] font-semibold text-[#FF99AC]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF99AC]" />
                      <span>Overdue ({formatDaysBadgeText(member.daysRemaining)})</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      <span>Active ({formatDaysBadgeText(member.daysRemaining)})</span>
                    </span>
                  )}
                </div>

                {/* Birthday Banner if today is Birthday */}
                {member.isBirthdayToday && (
                  <button
                    type="button"
                    onClick={() => onSendBirthdayWish(member)}
                    className="mt-3 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#8A0021] bg-[#6D001A] px-3 py-2 text-xs font-bold text-white shadow-[0_0_16px_rgba(109,0,26,0.6)] transition-all hover:bg-[#8A0021]"
                  >
                    <span>🎂 Send Birthday Wish via WhatsApp</span>
                  </button>
                )}

                {/* Primary Touch Actions Row: WhatsApp & Renew */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onQuickWhatsApp(member)}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                      member.status === 'Active' &&
                      (member.feeStatus === 'expired' || member.feeStatus === 'expiring')
                        ? 'border-[#6D001A] bg-[#6D001A]/40 text-[#FF99AC] hover:border-[#8A0021] hover:bg-[#8A0021] hover:text-white'
                        : 'border-[#262626] bg-[#141414] text-white hover:border-[#404040]'
                    }`}
                  >
                    <MessageSquareShare className="h-4 w-4" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenRenew(member)}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white px-3 py-2 text-xs font-bold text-black transition-all hover:bg-[#E5E5E5]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Renew</span>
                  </button>
                </div>

                {/* Secondary Actions: Edit, Delete, Event */}
                <div className="mt-2.5 flex items-center justify-between border-t border-white/5 pt-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onSelectPreviewMember(member.id)}
                    className="text-[11px] text-[#A3A3A3] hover:text-white"
                  >
                    {isPreviewSelected ? '● Active in Hub' : 'Preview in Hub'}
                  </button>

                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onViewReceipt(member)}
                      title="View or resend latest payment receipt"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-colors hover:border-emerald-400/60 hover:bg-emerald-500/20"
                    >
                      <Receipt className="h-3 w-3" />
                      <span>Receipt</span>
                    </button>
                    {onSendFestivalWish && (
                      <button
                        type="button"
                        onClick={() => onSendFestivalWish(member)}
                        title="Send festival wish"
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#262626] bg-[#141414] px-2.5 py-1 text-[11px] text-[#A3A3A3] hover:text-white"
                      >
                        <Sparkles className="h-3 w-3 text-[#FF99AC]" />
                        <span>Festival</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditMember(member)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#262626] bg-[#141414] px-2.5 py-1 text-[11px] text-[#A3A3A3] hover:text-white"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({ id: member.id, name: member.name })}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#262626] bg-[#141414] px-2.5 py-1 text-[11px] text-red-400 hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer note */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-5 py-3 text-xs text-[#A3A3A3]">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#FF99AC]" />
          <span>
            Fee &amp; renewal engine auto-evaluates membership validity and birthdays
            against local calendar date.
          </span>
        </div>
        <span className="font-mono-tabular">
          Showing {members.length} of {totalCounts.all} members
        </span>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setDeleteTarget(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="relative z-10 w-[95vw] sm:max-w-md my-auto max-h-[88dvh] overflow-y-auto rounded-2xl border border-red-500/30 bg-[#0D0D0D]/95 p-5 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/40 bg-red-950/40 text-red-300">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <h4 className="font-display text-base font-bold text-white">
                    Remove Member from Roster?
                  </h4>
                  <p className="mt-0.5 text-xs text-[#A3A3A3]">
                    Permanent deletion &middot; Auto-syncs to Excel
                  </p>
                </div>
              </div>

              <p className="mt-4 text-xs leading-relaxed text-[#A3A3A3]">
                Are you sure you want to delete <strong className="text-white">{deleteTarget.name}</strong>?
                This will update the active member roster and automatically sync to your linked Excel file.
              </p>

              <div className="mt-5 grid grid-cols-2 sm:flex sm:justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[44px] flex items-center justify-center rounded-xl border border-white/10 bg-[#141414] px-4 py-2 text-xs font-semibold text-[#A3A3A3] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteMember(deleteTarget.id, deleteTarget.name);
                    setDeleteTarget(null);
                  }}
                  className="min-h-[44px] flex items-center justify-center rounded-xl bg-red-700 px-4 py-2 text-xs font-bold text-white shadow-[0_0_16px_rgba(185,28,28,0.45)] hover:bg-red-600"
                >
                  Delete Member
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
