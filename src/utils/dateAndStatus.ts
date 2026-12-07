import {
  EnrichedMember,
  Member,
  MemberActivityStatus,
  MemberStatus,
} from '../types/gym';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Parses a YYYY-MM-DD string into a local midnight Date object
 * to avoid UTC timezone drift.
 */
export function parseLocalIsoDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 0, 0, 0, 0);
}

/**
 * Formats a Date object as YYYY-MM-DD in local time.
 */
export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds a specific number of calendar days to a YYYY-MM-DD date string.
 */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const date = parseLocalIsoDate(isoDate);
  date.setDate(date.getDate() + days);
  return toLocalIsoDate(date);
}

/**
 * Calculates calendar days remaining: endDate - today.
 * Positive = days left, 0 = expires today, Negative = days overdue.
 */
export function calculateDaysRemaining(
  endDateIso: string,
  referenceDate: Date = new Date()
): number {
  const todayMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const endMidnight = parseLocalIsoDate(endDateIso);
  return Math.round((endMidnight.getTime() - todayMidnight.getTime()) / MS_PER_DAY);
}

/**
 * Live Status Engine categorization:
 * - Active: > 7 days remaining
 * - Expiring Soon: 0 to 7 days remaining
 * - Overdue / Expired: < 0 days remaining
 */
export function deriveMemberStatus(daysRemaining: number): MemberStatus {
  if (daysRemaining > 7) return 'active';
  if (daysRemaining >= 0) return 'expiring';
  return 'expired';
}

/**
 * Checks if a member's birth month and day match referenceDate (today).
 * Supports YYYY-MM-DD or MM-DD.
 */
export function isBirthdayToday(
  dobIso?: string,
  referenceDate: Date = new Date()
): boolean {
  if (!dobIso || typeof dobIso !== 'string' || !dobIso.trim()) return false;
  const parts = dobIso.trim().split('-');
  if (parts.length < 2) return false;
  const month = parts.length === 3 ? parseInt(parts[1], 10) : parseInt(parts[0], 10);
  const day = parts.length === 3 ? parseInt(parts[2], 10) : parseInt(parts[1], 10);
  if (isNaN(month) || isNaN(day)) return false;

  const currentMonth = referenceDate.getMonth() + 1;
  const currentDay = referenceDate.getDate();
  return month === currentMonth && day === currentDay;
}

export function enrichMember(
  member: Member,
  referenceDate: Date = new Date()
): EnrichedMember {
  const daysRemaining = calculateDaysRemaining(member.endDate, referenceDate);
  const activityStatus: MemberActivityStatus =
    member.status === 'Inactive' ? 'Inactive' : 'Active';

  return {
    ...member,
    status: activityStatus,
    feeStatus: deriveMemberStatus(daysRemaining),
    daysRemaining,
    isBirthdayToday: isBirthdayToday(member.dob, referenceDate),
  };
}

/**
 * Computes exact renewal validity window:
 * - If member is active or expiring today (daysRemaining >= 0), extends from current endDate.
 * - If member is already overdue (daysRemaining < 0), resets cycle from today's date.
 */
export function computeRenewalDates(
  currentStartDate: string,
  currentEndDate: string,
  durationDays: number,
  referenceDate: Date = new Date()
): {
  mode: 'extended_from_expiry' | 'restarted_from_today';
  anchorDate: string;
  newStartDate: string;
  newEndDate: string;
} {
  const daysRemaining = calculateDaysRemaining(currentEndDate, referenceDate);
  const todayIso = toLocalIsoDate(referenceDate);

  if (daysRemaining >= 0) {
    return {
      mode: 'extended_from_expiry',
      anchorDate: currentEndDate,
      newStartDate: currentStartDate,
      newEndDate: addDaysToIsoDate(currentEndDate, durationDays),
    };
  }

  return {
    mode: 'restarted_from_today',
    anchorDate: todayIso,
    newStartDate: todayIso,
    newEndDate: addDaysToIsoDate(todayIso, durationDays),
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDisplayDate(isoDate: string): string {
  const date = parseLocalIsoDate(isoDate);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDaysBadgeText(daysRemaining: number): string {
  if (daysRemaining > 1) return `${daysRemaining}d left`;
  if (daysRemaining === 1) return '1d left';
  if (daysRemaining === 0) return 'Expires today';
  const overdueDays = Math.abs(daysRemaining);
  return `${overdueDays}d overdue`;
}

export function isSameCalendarMonth(
  isoDate: string,
  referenceDate: Date = new Date()
): boolean {
  const d = parseLocalIsoDate(isoDate);
  return (
    d.getFullYear() === referenceDate.getFullYear() &&
    d.getMonth() === referenceDate.getMonth()
  );
}

