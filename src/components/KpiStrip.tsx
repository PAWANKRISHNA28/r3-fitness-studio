import React from 'react';
import {
  AlertTriangle,
  Clock,
  IndianRupee,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { FilterKey } from '../types/gym';
import { formatINR } from '../utils/dateAndStatus';

interface KpiStripProps {
  totalCount: number;
  activeCount: number;
  expiringCount: number;
  expiredCount: number;
  collectedMonthlyRevenue: number;
  pendingDues: number;
  activeFilter: FilterKey;
  onSelectFilter: (filter: FilterKey) => void;
}

export const KpiStrip: React.FC<KpiStripProps> = ({
  totalCount,
  activeCount,
  expiringCount,
  expiredCount,
  collectedMonthlyRevenue,
  pendingDues,
  activeFilter,
  onSelectFilter,
}) => {
  const handleCardClick = (key: FilterKey) => {
    if (key !== 'all' && activeFilter === key) {
      onSelectFilter('all');
    } else {
      onSelectFilter(key);
    }
  };

  const retentionRate =
    totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0;

  return (
    <section
      aria-label="Executive KPI Summary"
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4"
    >
      {/* 1. Total Roster */}
      <button
        type="button"
        onClick={() => handleCardClick('all')}
        className={`group relative z-10 flex flex-col justify-between rounded-xl border p-3.5 sm:p-4 text-left backdrop-blur-xl transition-all duration-200 ${
          activeFilter === 'all'
            ? 'border-white/50 bg-[#141414]/85'
            : 'border-white/10 bg-[#0D0D0D]/80 hover:border-white/25 hover:bg-[#141414]/85'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#A3A3A3] uppercase truncate">
            Total Roster
          </span>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#141414]/80 text-white">
            <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </span>
        </div>
        <div className="mt-3 sm:mt-4">
          <div className="font-display font-mono-tabular text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {totalCount}
          </div>
          <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#A3A3A3]">
            {retentionRate}% fees paid standing
          </p>
        </div>
      </button>

      {/* 2. Fees Paid / Active */}
      <button
        type="button"
        onClick={() => handleCardClick('active')}
        className={`group relative z-10 flex flex-col justify-between rounded-xl border p-3.5 sm:p-4 text-left backdrop-blur-xl transition-all duration-200 ${
          activeFilter === 'active'
            ? 'border-white/70 bg-[#141414]/85 ring-1 ring-white/30'
            : 'border-white/10 bg-[#0D0D0D]/80 hover:border-white/25 hover:bg-[#141414]/85'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#A3A3A3] uppercase truncate">
            Fees Paid / Active
          </span>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#141414]/80 text-white">
            <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </span>
        </div>
        <div className="mt-3 sm:mt-4">
          <div className="font-display font-mono-tabular text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {activeCount}
          </div>
          <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#A3A3A3]">
            &gt; 7 days validity left
          </p>
        </div>
      </button>

      {/* 3. Renewal Due Soon */}
      <button
        type="button"
        onClick={() => handleCardClick('expiring')}
        className={`group relative z-10 flex flex-col justify-between rounded-xl border p-3.5 sm:p-4 text-left backdrop-blur-xl transition-all duration-200 ${
          activeFilter === 'expiring'
            ? 'border-white/70 bg-[#141414]/85 ring-1 ring-white/30'
            : 'border-white/10 bg-[#0D0D0D]/80 hover:border-white/25 hover:bg-[#141414]/85'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#A3A3A3] uppercase truncate">
            Due Soon
          </span>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#141414]/80 text-amber-200">
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </span>
        </div>
        <div className="mt-3 sm:mt-4">
          <div className="font-display font-mono-tabular text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {expiringCount}
          </div>
          <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#A3A3A3]">
            Due in 0–7 days
          </p>
        </div>
      </button>

      {/* 4. Fees Overdue (Highlighted with Deep Burgundy border & glow) */}
      <button
        type="button"
        onClick={() => handleCardClick('expired')}
        className={`burgundy-glow burgundy-glow-hover group relative z-10 flex flex-col justify-between rounded-xl border p-3.5 sm:p-4 text-left backdrop-blur-xl transition-all duration-200 ${
          activeFilter === 'expired'
            ? 'border-[#8A0021] bg-[#18040A]/85 ring-1 ring-[#FF99AC]/40'
            : 'border-[#6D001A] bg-[#0D0D0D]/80 hover:border-[#8A0021] hover:bg-[#140509]/85'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#FF99AC] uppercase truncate">
            Fees Overdue
          </span>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-[#6D001A] bg-[#6D001A]/40 text-[#FF99AC]">
            <AlertTriangle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </span>
        </div>
        <div className="mt-3 sm:mt-4">
          <div className="flex items-baseline gap-2">
            <span className="font-display font-mono-tabular text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {expiredCount}
            </span>
            {expiredCount > 0 && (
              <span className="rounded-full border border-[#6D001A] bg-[#6D001A]/50 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-semibold tracking-wider text-[#FF99AC] uppercase">
                Due
              </span>
            )}
          </div>
          <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#FF99AC]/80">
            Overdue &middot; &lt; 0d left
          </p>
        </div>
      </button>

      {/* 5. Collected Monthly Revenue + Pending Dues */}
      <button
        type="button"
        onClick={() => handleCardClick('dues')}
        className={`group relative z-10 col-span-2 md:col-span-1 flex flex-col justify-between rounded-xl border p-3.5 sm:p-4 text-left backdrop-blur-xl transition-all duration-200 ${
          activeFilter === 'dues'
            ? 'border-white/70 bg-[#141414]/85 ring-1 ring-white/30'
            : 'border-white/10 bg-[#0D0D0D]/80 hover:border-white/25 hover:bg-[#141414]/85'
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.14em] text-[#A3A3A3] uppercase truncate">
            Monthly Revenue
          </span>
          <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#141414]/80 text-white">
            <IndianRupee className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </span>
        </div>
        <div className="mt-3 sm:mt-4">
          <div className="font-display font-mono-tabular text-2xl sm:text-3xl font-bold tracking-tight text-white">
            {formatINR(collectedMonthlyRevenue)}
          </div>
          <div className="mt-0.5 sm:mt-1 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
            <span className="text-[#A3A3A3]">Pending dues:</span>
            <span className="font-mono-tabular font-semibold text-[#FF99AC]">
              {formatINR(pendingDues)}
            </span>
          </div>
        </div>
      </button>
    </section>
  );
};

