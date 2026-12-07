import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Cake, Calendar, CheckCircle2, Edit3, Mail, Users, X } from 'lucide-react';
import { PLAN_MAP, PLAN_TIERS } from '../constants/plans';
import { Gender, Member, MemberActivityStatus, PlanTierId } from '../types/gym';
import {
  addDaysToIsoDate,
  formatDisplayDate,
  toLocalIsoDate,
} from '../utils/dateAndStatus';
import { PlanFeeFields } from './PlanFeeFields';

interface EditMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: Member | null;
  onSaveMember: (updated: Member) => void;
}

export const EditMemberModal: React.FC<EditMemberModalProps> = ({
  isOpen,
  onClose,
  member,
  onSaveMember,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [status, setStatus] = useState<MemberActivityStatus>('Active');
  const [planId, setPlanId] = useState<PlanTierId>('month_1');
  const [customPlanName, setCustomPlanName] = useState('');
  const [customDurationDays, setCustomDurationDays] = useState<string>('30');
  const [amount, setAmount] = useState<string>('999');
  const [startDate, setStartDate] = useState<string>(toLocalIsoDate());
  const [endDate, setEndDate] = useState<string>(toLocalIsoDate());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !member) return;
    setName(member.name);
    setPhone(member.phone);
    setEmail(member.email || '');
    setDob(member.dob || '');
    setGender(member.gender || 'Male');
    setStatus(member.status === 'Inactive' ? 'Inactive' : 'Active');
    const validPlan = PLAN_MAP[member.planId] ?? PLAN_TIERS[0];
    setPlanId(validPlan.id);
    setCustomPlanName(
      member.planId === 'custom' ? member.planName || '' : ''
    );
    setCustomDurationDays(
      String(member.customDurationDays || validPlan.durationDays || 30)
    );
    setAmount(String(member.amount || validPlan.defaultAmount));
    setStartDate(member.startDate);
    setEndDate(member.endDate);
    setError(null);
  }, [isOpen, member]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !member) return null;

  const handlePlanChange = (nextPlanId: PlanTierId) => {
    setPlanId(nextPlanId);
    const plan = PLAN_MAP[nextPlanId] ?? PLAN_TIERS[0];
    setAmount(String(plan.defaultAmount));
    const effectiveDays =
      nextPlanId === 'custom'
        ? Math.max(1, parseInt(customDurationDays || '30', 10) || 30)
        : plan.durationDays;
    if (startDate) {
      setEndDate(addDaysToIsoDate(startDate, effectiveDays));
    }
  };

  const handleCustomDurationChange = (daysStr: string) => {
    setCustomDurationDays(daysStr);
    const parsed = Math.max(1, parseInt(daysStr || '30', 10) || 30);
    if (startDate && planId === 'custom') {
      setEndDate(addDaysToIsoDate(startDate, parsed));
    }
  };

  const handleStartDateChange = (newStart: string) => {
    setStartDate(newStart);
    const plan = PLAN_MAP[planId] ?? PLAN_TIERS[0];
    const effectiveDays =
      planId === 'custom'
        ? Math.max(1, parseInt(customDurationDays || '30', 10) || 30)
        : plan.durationDays;
    if (newStart) {
      setEndDate(addDaysToIsoDate(newStart, effectiveDays));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const digits = phone.replace(/\D/g, '');
    const numericAmount = Number(amount);

    if (!trimmedName) {
      setError('Member full name is required.');
      return;
    }
    if (digits.length < 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid fee in INR.');
      return;
    }
    if (!startDate || !endDate) {
      setError('Both start and expiration dates are required.');
      return;
    }

    const plan = PLAN_MAP[planId] ?? PLAN_TIERS[0];
    const effectiveDays =
      planId === 'custom'
        ? Math.max(1, parseInt(customDurationDays || '30', 10) || 30)
        : plan.durationDays;

    const trimmedEmail = email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid email address or leave the field blank.');
      return;
    }

    onSaveMember({
      ...member,
      name: trimmedName,
      phone: phone.trim(),
      email: trimmedEmail || undefined,
      dob: dob ? dob.trim() : undefined,
      gender,
      status,
      planId,
      planName:
        planId === 'custom'
          ? customPlanName.trim() || 'Custom Plan'
          : plan.label,
      customDurationDays: planId === 'custom' ? effectiveDays : undefined,
      amount: Math.round(numericAmount),
      startDate,
      endDate,
    });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-member-title"
    >
      <div
        className="relative z-10 w-[95vw] sm:max-w-xl my-auto max-h-[88dvh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0D0D0D]/95 shadow-[0_24px_80px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0D0D0D]/95 px-4 sm:px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#6D001A] bg-[#6D001A]/35 text-[#FF99AC]">
              <Edit3 className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="edit-member-title"
                className="font-display text-base font-bold text-white truncate"
              >
                Edit &mdash; {member.name}
              </h3>
              <p className="text-xs text-[#A3A3A3]">
                Real-time Excel sync enabled
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#A3A3A3] transition-colors hover:bg-[#141414] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-6">
          {error && (
            <div className="rounded-xl border border-[#8A0021] bg-[#6D001A]/35 px-3.5 py-2.5 text-xs font-medium text-[#FF99AC]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-member-name"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Full Name
              </label>
              <input
                id="edit-member-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#6D001A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-member-phone"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                WhatsApp Phone
              </label>
              <input
                id="edit-member-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-sm text-white focus:border-[#6D001A] focus:outline-none"
              />
            </div>
          </div>

          {/* Optional Email & Date of Birth */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-member-email"
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                <Mail className="h-3.5 w-3.5 text-[#FF99AC]" />
                <span>Email Address (Optional)</span>
              </label>
              <input
                id="edit-member-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g., member@gmail.com"
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-member-dob"
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                <Cake className="h-3.5 w-3.5 text-[#FF99AC]" />
                <span>Date of Birth (Optional)</span>
              </label>
              <input
                id="edit-member-dob"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-sm text-white [color-scheme:dark] focus:border-[#6D001A] focus:outline-none"
              />
            </div>
          </div>

          {/* Gender Segmented Pill Selector */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
              <Users className="h-3.5 w-3.5 text-[#FF99AC]" />
              <span>Gender</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['Male', 'Female', 'Other'] as const).map((g) => {
                const isActive = gender === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`min-h-[42px] flex items-center justify-center rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#880E27] bg-[#240911] text-white shadow-[0_0_16px_rgba(136,14,39,0.4)]'
                        : 'bg-[#141417] border-[#242429] text-zinc-400 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <span>{g}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Member Status Selector (Active vs Inactive) */}
          <div>
            <label className="mb-1.5 flex items-center justify-between text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
              <span className="flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 text-[#FF99AC]" />
                <span>Member Status</span>
              </span>
              <span className="text-[10px] lowercase text-[#A3A3A3]/70 font-normal">
                {status === 'Active' ? 'Regular enrolled member' : 'Stopped / Left gym'}
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus('Active')}
                className={`min-h-[42px] flex items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  status === 'Active'
                    ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.25)]'
                    : 'bg-[#141417] border-[#242429] text-zinc-400 hover:border-white/20 hover:text-white'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>Active (Regular)</span>
              </button>
              <button
                type="button"
                onClick={() => setStatus('Inactive')}
                className={`min-h-[42px] flex items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                  status === 'Inactive'
                    ? 'border-zinc-500/60 bg-zinc-800/60 text-zinc-200 shadow-[0_0_16px_rgba(161,161,170,0.2)]'
                    : 'bg-[#141417] border-[#242429] text-zinc-400 hover:border-white/20 hover:text-white'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-zinc-400" />
                <span>Inactive (Stopped / Left)</span>
              </button>
            </div>
          </div>

          <PlanFeeFields
            planLabelTitle="Membership Plan Tier"
            feeLabelTitle="Fee Amount (INR)"
            feeInputId="edit-member-amount"
            planId={planId}
            onSelectPlan={handlePlanChange}
            amount={amount}
            onChangeAmount={setAmount}
            customPlanName={customPlanName}
            onChangeCustomPlanName={setCustomPlanName}
            customDurationDays={customDurationDays}
            onChangeCustomDurationDays={handleCustomDurationChange}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-member-start"
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                <Calendar className="h-3.5 w-3.5" />
                Start Date
              </label>
              <input
                id="edit-member-start"
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-sm text-white [color-scheme:dark] focus:border-[#6D001A] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-member-end"
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                <Calendar className="h-3.5 w-3.5" />
                Expiry Date
              </label>
              <input
                id="edit-member-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-sm text-white [color-scheme:dark] focus:border-[#6D001A] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#000000] px-4 py-3 text-xs">
            <span className="text-[#A3A3A3]">Calculated Expiration:</span>
            <span className="font-mono-tabular font-bold text-white">
              {formatDisplayDate(endDate)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex items-center justify-center rounded-xl border border-[#262626] bg-[#141414] px-4 py-2.5 text-xs font-semibold text-[#A3A3A3] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-black transition-colors hover:bg-[#E5E5E5]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Save &amp; Sync</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
