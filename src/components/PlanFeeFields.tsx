import React from 'react';
import { IndianRupee } from 'lucide-react';
import { PLAN_MAP, PLAN_TIERS } from '../constants/plans';
import { PlanTierId } from '../types/gym';
import { formatINR } from '../utils/dateAndStatus';

interface PlanFeeFieldsProps {
  planLabelTitle: string;
  feeLabelTitle: string;
  feeInputId: string;
  planId: PlanTierId;
  onSelectPlan: (nextPlanId: PlanTierId) => void;
  amount: string;
  onChangeAmount: (value: string) => void;
  customPlanName?: string;
  onChangeCustomPlanName?: (value: string) => void;
  customDurationDays?: number | string;
  onChangeCustomDurationDays?: (value: string) => void;
}

/**
 * Shared plan tier selector and editable INR fee field with quick-select
 * preset pills (e.g., ₹999 / ₹1,000 for 1 Month) and Custom Plan inputs.
 */
export const PlanFeeFields: React.FC<PlanFeeFieldsProps> = ({
  planLabelTitle,
  feeLabelTitle,
  feeInputId,
  planId,
  onSelectPlan,
  amount,
  onChangeAmount,
  customPlanName,
  onChangeCustomPlanName,
  customDurationDays,
  onChangeCustomDurationDays,
}) => {
  const selectedPlan = PLAN_MAP[planId] ?? PLAN_TIERS[0];
  const presetAmounts = selectedPlan.presetAmounts ?? [];

  return (
    <div className="space-y-4">
      <div>
        <span className="mb-2 block text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
          {planLabelTitle}
        </span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PLAN_TIERS.map((tier) => {
            const selected = tier.id === selectedPlan.id;
            const priceLabel =
              tier.id === 'custom'
                ? tier.description || 'Enter custom name, days & fee'
                : tier.presetAmounts?.length
                ? tier.presetAmounts.map((v) => formatINR(v)).join(' / ')
                : formatINR(tier.defaultAmount);

            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => onSelectPlan(tier.id)}
                className={`flex flex-col rounded-xl border p-3 text-left transition-all ${
                  selected
                    ? 'border-[#8A0021] bg-[#6D001A]/35 text-white shadow-[0_0_16px_rgba(109,0,26,0.35)]'
                    : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:border-[#404040] hover:text-white'
                } ${tier.id === 'custom' ? 'sm:col-span-2' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">
                    {tier.label}
                  </span>
                  {tier.id === 'custom' && (
                    <span className="rounded bg-[#6D001A]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#FF99AC]">
                      Self-Typed
                    </span>
                  )}
                </div>
                <span className="font-mono-tabular mt-0.5 text-[11px] text-[#FF99AC]">
                  {priceLabel}
                </span>
              </button>
            );
          })}
        </div>

        {/* Custom Plan Name & Duration Inputs */}
        {selectedPlan.id === 'custom' && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-white/10 bg-[#000000]/60 p-3.5">
            <div>
              <label
                htmlFor="custom-plan-name"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Custom Plan Name
              </label>
              <input
                id="custom-plan-name"
                type="text"
                placeholder="e.g. 6 Months Transformation, Couple Offer"
                value={customPlanName || ''}
                onChange={(e) => onChangeCustomPlanName?.(e.target.value)}
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-xs text-white placeholder-[#A3A3A3]/60 transition-colors focus:border-[#6D001A] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="custom-duration-days"
                className="mb-1.5 block text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Duration (Days)
              </label>
              <input
                id="custom-duration-days"
                type="number"
                min={1}
                step={1}
                placeholder="e.g. 45, 180"
                value={customDurationDays || ''}
                onChange={(e) => onChangeCustomDurationDays?.(e.target.value)}
                className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2.5 text-xs text-white placeholder-[#A3A3A3]/60 transition-colors focus:border-[#6D001A] focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor={feeInputId}
          className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
        >
          <IndianRupee className="h-3.5 w-3.5" />
          <span>{feeLabelTitle}</span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[160px] flex-1">
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-[#A3A3A3]">
              ₹
            </span>
            <input
              id={feeInputId}
              type="number"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => onChangeAmount(e.target.value)}
              className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] py-2.5 pr-3.5 pl-8 text-sm text-white focus:border-[#6D001A] focus:outline-none"
            />
          </div>

          {presetAmounts.length > 0 && (
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Quick-select fee presets"
            >
              {presetAmounts.map((preset) => {
                const isActive = Number(amount) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeAmount(String(preset))}
                    className={`font-mono-tabular rounded-full border px-3 py-2 text-xs font-semibold transition-all ${
                      isActive
                        ? 'border-[#8A0021] bg-[#6D001A] text-white shadow-[0_0_14px_rgba(109,0,26,0.45)]'
                        : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:border-[#404040] hover:text-white'
                    }`}
                  >
                    {formatINR(preset)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
