import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, RefreshCw, X } from 'lucide-react';
import { PLAN_MAP, PLAN_TIERS } from '../constants/plans';
import { EnrichedMember, PlanTierId } from '../types/gym';
import {
  computeRenewalDates,
  formatDaysBadgeText,
  formatDisplayDate,
} from '../utils/dateAndStatus';
import { PlanFeeFields } from './PlanFeeFields';

interface RenewModalProps {
  member: EnrichedMember | null;
  onClose: () => void;
  onConfirmRenew: (payload: {
    memberId: string;
    planId: PlanTierId;
    planName?: string;
    customDurationDays?: number;
    amount: number;
    newStartDate: string;
    newEndDate: string;
  }) => void;
}

export const RenewModal: React.FC<RenewModalProps> = ({
  member,
  onClose,
  onConfirmRenew,
}) => {
  const [planId, setPlanId] = useState<PlanTierId>('month_1');
  const [customPlanName, setCustomPlanName] = useState('');
  const [customDurationDays, setCustomDurationDays] = useState<string>('30');
  const [amount, setAmount] = useState<string>(
    String(PLAN_MAP.month_1.defaultAmount)
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!member) return;
    const validPlan = PLAN_MAP[member.planId] ?? PLAN_TIERS[0];
    setPlanId(validPlan.id);
    setCustomPlanName(
      member.planId === 'custom' ? member.planName || '' : ''
    );
    setCustomDurationDays(
      String(member.customDurationDays || validPlan.durationDays || 30)
    );
    setAmount(String(member.amount || validPlan.defaultAmount));
    setError(null);
  }, [member]);

  useEffect(() => {
    if (!member) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [member, onClose]);

  if (!member) return null;

  const selectedPlan = PLAN_MAP[planId] ?? PLAN_TIERS[0];
  const effectiveDays =
    planId === 'custom'
      ? Math.max(1, parseInt(customDurationDays || '30', 10) || 30)
      : selectedPlan.durationDays;

  const renewalPreview = computeRenewalDates(
    member.startDate,
    member.endDate,
    effectiveDays
  );

  const handlePlanSelect = (nextPlanId: PlanTierId) => {
    setPlanId(nextPlanId);
    setAmount(String((PLAN_MAP[nextPlanId] ?? PLAN_TIERS[0]).defaultAmount));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid renewal amount in INR.');
      return;
    }

    onConfirmRenew({
      memberId: member.id,
      planId,
      planName:
        planId === 'custom'
          ? customPlanName.trim() || 'Custom Plan'
          : selectedPlan.label,
      customDurationDays: planId === 'custom' ? effectiveDays : undefined,
      amount: Math.round(numericAmount),
      newStartDate: renewalPreview.newStartDate,
      newEndDate: renewalPreview.newEndDate,
    });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="renew-modal-title"
    >
      <div
        className="relative z-10 w-[95vw] sm:max-w-xl my-auto max-h-[88dvh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0D0D0D]/95 shadow-[0_24px_80px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-[#0D0D0D]/95 px-4 sm:px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-white text-black">
              <RefreshCw className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="renew-modal-title"
                className="font-display text-base font-bold text-white truncate"
              >
                Renew &mdash; {member.name}
              </h3>
              <p className="font-mono-tabular text-xs text-[#A3A3A3]">
                Current Expiry:{' '}
                {formatDisplayDate(member.endDate)} (
                {formatDaysBadgeText(member.daysRemaining)})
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

          {/* Smart Anchor Banner */}
          <div
            className={`rounded-xl border p-3.5 text-xs ${
              renewalPreview.mode === 'extended_from_expiry'
                ? 'border-[#262626] bg-[#141414] text-white'
                : 'border-[#6D001A] bg-[#6D001A]/25 text-[#FF99AC]'
            }`}
          >
            <span className="font-semibold">
              {renewalPreview.mode === 'extended_from_expiry'
                ? 'Seamless Extension Active:'
                : 'Overdue Reset Rule Applied:'}
            </span>{' '}
            {renewalPreview.mode === 'extended_from_expiry'
              ? `Member still has valid days. Adding ${effectiveDays} days onto current expiry (${formatDisplayDate(member.endDate)}).`
              : `Membership is overdue. Starting fresh ${effectiveDays}-day cycle from today (${formatDisplayDate(renewalPreview.anchorDate)}).`}
          </div>

          {/* Plan Selector & Collected Amount */}
          <PlanFeeFields
            planLabelTitle="Select Renewal Tier"
            feeLabelTitle="Collected Amount (INR)"
            feeInputId="renew-amount"
            planId={planId}
            onSelectPlan={handlePlanSelect}
            amount={amount}
            onChangeAmount={setAmount}
            customPlanName={customPlanName}
            onChangeCustomPlanName={setCustomPlanName}
            customDurationDays={customDurationDays}
            onChangeCustomDurationDays={setCustomDurationDays}
          />

          {/* Before -> After Summary */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#262626] bg-[#000000] px-4 py-3.5">
            <div>
              <span className="text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                Previous Expiry
              </span>
              <div className="font-mono-tabular mt-0.5 text-sm font-medium text-[#A3A3A3]">
                {formatDisplayDate(member.endDate)}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[#FF99AC]" />
            <div className="text-right">
              <span className="text-[10px] font-semibold tracking-[0.12em] text-[#FF99AC] uppercase">
                New Valid Until
              </span>
              <div className="font-mono-tabular mt-0.5 text-sm font-bold text-white">
                {formatDisplayDate(renewalPreview.newEndDate)}
              </div>
            </div>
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
              <span>Confirm Renewal</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
