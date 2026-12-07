import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AuditLogEntry,
  AuditLogTemplateType,
  Gender,
  Member,
  MemberActivityStatus,
  MessageTemplates,
  PaymentReceipt,
  ReceiptPaymentStatus,
} from '../types/gym';
import { DEFAULT_ADMIN_PIN } from '../constants/plans';
import { mapPlanNameToId } from '../utils/excelEngine';
import { formatDisplayDate, toLocalIsoDate } from '../utils/dateAndStatus';

export const DEFAULT_SUPABASE_URL = 'https://swafixnngifmrfxhhdum.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY =
  'sb_publishable_qh1EV79zYGpVKcezFuKp-w_OqlRP9Sd';

const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL
).trim();
const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY
).trim();

export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl && supabaseAnonKey
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export type CloudSyncStatus = 'cloud_live' | 'sync_error' | 'local_mode';

export interface StudioSettingsPayload {
  upiId: string;
  adminPin: string;
  templates: MessageTemplates;
}

export interface SupabaseOpResult {
  ok: boolean;
  error?: string;
}

// ============================================================
// Row <-> Domain Model Mappers (Matched to Live Supabase Schema)
// ============================================================

function memberToRow(
  m: Member,
  includeGender = true,
  includeStatus = true
): Record<string, unknown> {
  const row: Record<string, unknown> = {
    id: m.id,
    name: m.name,
    phone: m.phone,
    email: m.email || null,
    dob: m.dob || null,
    plan_name: m.planName,
    fee_inr: m.amount,
    start_date: m.startDate,
    expiry_date: m.endDate,
  };
  if (includeGender) {
    row.gender = m.gender || 'Male';
  }
  if (includeStatus) {
    row.status = m.status === 'Inactive' ? 'Inactive' : 'Active';
  }
  return row;
}

export function rowToMember(row: Record<string, unknown>): Member {
  const planName = String(row.plan_name || '1 Month');
  const planId = mapPlanNameToId(planName);
  const fee = Number(row.fee_inr ?? row.amount ?? 0);
  const startDate = String(row.start_date || toLocalIsoDate());
  const endDate = String(row.expiry_date || row.end_date || startDate);

  const rawGender = String(row.gender || '').trim().toLowerCase();
  let gender: Gender = 'Male';
  if (rawGender === 'female' || rawGender === 'f') {
    gender = 'Female';
  } else if (rawGender === 'other' || rawGender === 'o') {
    gender = 'Other';
  } else {
    gender = 'Male';
  }

  const rawStatus = String(row.status || '').trim().toLowerCase();
  const status: MemberActivityStatus =
    rawStatus === 'inactive' || rawStatus === 'stopped' || rawStatus === 'left'
      ? 'Inactive'
      : 'Active';

  return {
    id: String(row.id || ''),
    name: String(row.name || ''),
    gender,
    status,
    phone: String(row.phone || ''),
    email: row.email ? String(row.email) : undefined,
    dob: row.dob ? String(row.dob) : undefined,
    planId,
    planName,
    amount: Number.isFinite(fee) ? fee : 0,
    startDate,
    endDate,
    lastPaymentDate: startDate,
    lastPaymentAmount: Number.isFinite(fee) ? fee : 0,
  };
}

function receiptToRow(r: PaymentReceipt): Record<string, unknown> {
  const subTotal = typeof r.subTotal === 'number' ? r.subTotal : r.amount;
  const discount = typeof r.discount === 'number' ? r.discount : 0;
  const balanceDue = typeof r.balanceDue === 'number' ? Math.max(0, r.balanceDue) : 0;
  const netAmount = Math.max(0, subTotal - discount - balanceDue);
  const validity =
    (r.validityText || '').trim() ||
    `${formatDisplayDate(r.startDate)} to ${formatDisplayDate(r.endDate)}`;

  return {
    receipt_no: r.receiptNo,
    member_id: r.memberId,
    client_name: r.memberName,
    phone: r.phone,
    email: r.email || null,
    plan_name: r.planName,
    validity_period: validity,
    sub_total: subTotal,
    discount,
    total_paid: netAmount,
    payment_method: r.paymentMethod || 'UPI / GPay',
    payment_status: r.paymentStatus || 'PAID',
    receipt_date: r.receiptDateTime || r.paymentDate || toLocalIsoDate(),
    custom_notes: r.notes ?? null,
    created_at: r.createdAt || new Date().toISOString(),
  };
}

export function rowToReceipt(row: Record<string, unknown>): PaymentReceipt {
  const totalPaid = Number(row.total_paid ?? row.amount ?? 0);
  const subTotal =
    row.sub_total != null && Number.isFinite(Number(row.sub_total))
      ? Number(row.sub_total)
      : totalPaid;
  const discount =
    row.discount != null && Number.isFinite(Number(row.discount))
      ? Number(row.discount)
      : 0;
  const rawStatus = String(row.payment_status || 'PAID').toUpperCase();
  const paymentStatus: ReceiptPaymentStatus = rawStatus.includes('PARTIAL')
    ? 'PARTIAL'
    : rawStatus.includes('PENDING')
    ? 'PENDING'
    : 'PAID';
  const balanceDue = Math.max(0, subTotal - discount - totalPaid);

  const createdAt = String(row.created_at || new Date().toISOString());
  const createdIsoDate = createdAt.slice(0, 10);
  const receiptDateStr = row.receipt_date ? String(row.receipt_date) : '';
  const receiptNo = String(row.receipt_no || '');

  return {
    receiptNo,
    memberId: String(row.member_id || ''),
    memberName: String(row.client_name || row.member_name || ''),
    phone: String(row.phone || ''),
    email: row.email ? String(row.email) : undefined,
    planName: String(row.plan_name || ''),
    subTotal,
    discount,
    balanceDue: balanceDue > 0 ? balanceDue : undefined,
    amount: totalPaid,
    startDate: String(row.start_date || createdIsoDate),
    endDate: String(row.end_date || createdIsoDate),
    validityText: row.validity_period
      ? String(row.validity_period)
      : row.validity_text
      ? String(row.validity_text)
      : undefined,
    paymentDate: createdIsoDate,
    receiptDateTime: receiptDateStr || undefined,
    paymentMethod: row.payment_method ? String(row.payment_method) : 'UPI / GPay',
    paymentStatus,
    notes:
      row.custom_notes != null
        ? String(row.custom_notes)
        : row.notes != null
        ? String(row.notes)
        : undefined,
    kind: receiptNo.startsWith('R3-BILL-') ? 'quick_bill' : 'new',
    createdAt,
  };
}

function formatTemplateTypeForDb(type: AuditLogTemplateType): string {
  switch (type) {
    case 'auto_email_receipt':
      return 'Auto Email Receipt';
    case 'email_receipt':
      return 'Email Receipt';
    case 'payment_receipt':
      return 'Payment Receipt';
    case 'festival_event':
      return 'Festival / Event Wish';
    case 'birthday':
      return 'Birthday Wish';
    case 'overdue':
      return 'Fees Overdue';
    default:
      return 'Expiring Today';
  }
}

function logToRow(l: AuditLogEntry): Record<string, unknown> {
  return {
    id: l.id,
    member_id: l.memberId,
    member_name: l.memberName,
    phone: l.phone,
    template_type: formatTemplateTypeForDb(l.templateType),
    sent_at: l.timestamp || new Date().toISOString(),
  };
}

export function rowToLog(row: Record<string, unknown>): AuditLogEntry {
  const rawType = String(row.template_type || 'pre_expiry').toLowerCase();
  let templateType: AuditLogTemplateType = 'pre_expiry';
  if (rawType === 'auto_email_receipt' || rawType.includes('auto email')) {
    templateType = 'auto_email_receipt';
  } else if (rawType === 'email_receipt' || rawType.includes('email')) {
    templateType = 'email_receipt';
  } else if (rawType === 'payment_receipt' || rawType.includes('receipt')) {
    templateType = 'payment_receipt';
  } else if (rawType === 'festival_event' || rawType.includes('festival')) {
    templateType = 'festival_event';
  } else if (rawType === 'birthday') {
    templateType = 'birthday';
  } else if (rawType === 'overdue') {
    templateType = 'overdue';
  }

  return {
    id: String(row.id || ''),
    timestamp: String(row.sent_at || row.timestamp || new Date().toISOString()),
    memberId: String(row.member_id || ''),
    memberName: String(row.member_name || ''),
    phone: String(row.phone || ''),
    templateType,
    amount: Number(row.amount || 0),
    upiId: row.upi_id ? String(row.upi_id) : '',
    message: row.message ? String(row.message) : `${formatTemplateTypeForDb(templateType)} dispatched`,
  };
}

function rowToSettings(row: Record<string, unknown>): Partial<StudioSettingsPayload> {
  const result: Partial<StudioSettingsPayload> = {};
  if (row.upi_id !== undefined && row.upi_id !== null) {
    result.upiId = String(row.upi_id);
  }
  const rawPin = String(row.admin_pin || '').trim();
  if (/^\d{6}$/.test(rawPin)) {
    result.adminPin = rawPin;
  }

  const preExpiry = row.pre_expiry_template ? String(row.pre_expiry_template) : '';
  const overdue = row.overdue_template ? String(row.overdue_template) : '';
  const birthday = row.birthday_template ? String(row.birthday_template) : '';
  const festival = row.festival_template
    ? String(row.festival_template)
    : row.festival_event_template
    ? String(row.festival_event_template)
    : '';

  if (preExpiry || overdue || birthday || festival) {
    result.templates = {
      pre_expiry: preExpiry,
      overdue,
      birthday,
      festival_event: festival,
    };
  }

  return result;
}

// ============================================================
// Test Query, Initial Fetch & Mutation Sync Operations
// ============================================================

export async function testSupabaseConnection(): Promise<{
  ok: boolean;
  settings: Partial<StudioSettingsPayload> | null;
  error?: string;
}> {
  if (!supabase) {
    return {
      ok: false,
      settings: null,
      error: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env',
    };
  }

  try {
    const { data, error } = await supabase
      .from('studio_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        settings: null,
        error: `studio_settings query failed: ${error.message}`,
      };
    }

    return {
      ok: true,
      settings: data ? rowToSettings(data as Record<string, unknown>) : null,
    };
  } catch (err) {
    return {
      ok: false,
      settings: null,
      error: err instanceof Error ? err.message : 'Network error reaching Supabase',
    };
  }
}

export async function fetchAllFromSupabase(): Promise<{
  ok: boolean;
  members: Member[];
  receipts: PaymentReceipt[];
  auditLogs: AuditLogEntry[];
  settings: Partial<StudioSettingsPayload> | null;
  error?: string;
}> {
  if (!supabase) {
    return {
      ok: false,
      members: [],
      receipts: [],
      auditLogs: [],
      settings: null,
      error: 'Supabase environment variables are not configured.',
    };
  }

  // Step 1: Test query on studio_settings first to verify connectivity & auth/RLS
  const testRes = await testSupabaseConnection();
  if (!testRes.ok) {
    return {
      ok: false,
      members: [],
      receipts: [],
      auditLogs: [],
      settings: null,
      error: testRes.error,
    };
  }

  try {
    const [membersRes, receiptsRes, logsRes] = await Promise.all([
      supabase.from('members').select('*'),
      supabase.from('payment_receipts').select('*'),
      supabase.from('reminder_logs').select('*'),
    ]);

    const firstError =
      membersRes.error || receiptsRes.error || logsRes.error;
    if (firstError) {
      return {
        ok: false,
        members: [],
        receipts: [],
        auditLogs: [],
        settings: testRes.settings,
        error: firstError.message,
      };
    }

    const receipts = (receiptsRes.data || [])
      .map((r) => rowToReceipt(r as Record<string, unknown>))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const auditLogs = (logsRes.data || [])
      .map((r) => rowToLog(r as Record<string, unknown>))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    return {
      ok: true,
      members: (membersRes.data || []).map((r) =>
        rowToMember(r as Record<string, unknown>)
      ),
      receipts,
      auditLogs,
      settings: testRes.settings,
    };
  } catch (err) {
    return {
      ok: false,
      members: [],
      receipts: [],
      auditLogs: [],
      settings: null,
      error: err instanceof Error ? err.message : 'Unexpected Supabase fetch error',
    };
  }
}

export async function upsertMemberInSupabase(
  member: Member
): Promise<SupabaseOpResult> {
  if (!supabase) return { ok: false };
  try {
    const { error } = await supabase
      .from('members')
      .upsert(memberToRow(member), { onConflict: 'id' });
    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('status') || lower.includes('gender')) {
        const includeGender = !lower.includes('gender');
        const includeStatus = !lower.includes('status');
        const { error: retryErr } = await supabase
          .from('members')
          .upsert(memberToRow(member, includeGender, includeStatus), { onConflict: 'id' });
        if (!retryErr) return { ok: true };
      }
      console.warn('Supabase member upsert error:', error.message);
      return { ok: false, error: `members upsert: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `members upsert: ${msg}` };
  }
}

export async function bulkUpsertMembersInSupabase(
  members: Member[]
): Promise<SupabaseOpResult> {
  if (!supabase || members.length === 0) return { ok: true };
  try {
    const { error } = await supabase
      .from('members')
      .upsert(members.map((m) => memberToRow(m)), { onConflict: 'id' });
    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('status') || lower.includes('gender')) {
        const includeGender = !lower.includes('gender');
        const includeStatus = !lower.includes('status');
        const { error: retryErr } = await supabase
          .from('members')
          .upsert(members.map((m) => memberToRow(m, includeGender, includeStatus)), { onConflict: 'id' });
        if (!retryErr) return { ok: true };
      }
      console.warn('Supabase bulk members upsert error:', error.message);
      return { ok: false, error: `members bulk upsert: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `members bulk upsert: ${msg}` };
  }
}

export async function deleteMemberInSupabase(
  memberId: string
): Promise<SupabaseOpResult> {
  if (!supabase) return { ok: false };
  try {
    const { error } = await supabase.from('members').delete().eq('id', memberId);
    if (error) {
      console.warn('Supabase member delete error:', error.message);
      return { ok: false, error: `members delete: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `members delete: ${msg}` };
  }
}

export async function upsertReceiptInSupabase(
  receipt: PaymentReceipt,
  previousReceiptNo?: string
): Promise<SupabaseOpResult> {
  if (!supabase) return { ok: false };
  try {
    const { error } = await supabase
      .from('payment_receipts')
      .upsert(receiptToRow(receipt), { onConflict: 'receipt_no' });
    if (error) {
      console.warn('Supabase receipt upsert error:', error.message);
      return { ok: false, error: `payment_receipts upsert: ${error.message}` };
    }
    if (previousReceiptNo && previousReceiptNo !== receipt.receiptNo) {
      await supabase
        .from('payment_receipts')
        .delete()
        .eq('receipt_no', previousReceiptNo);
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `payment_receipts upsert: ${msg}` };
  }
}

export async function bulkUpsertReceiptsInSupabase(
  receipts: PaymentReceipt[]
): Promise<SupabaseOpResult> {
  if (!supabase || receipts.length === 0) return { ok: true };
  try {
    const { error } = await supabase
      .from('payment_receipts')
      .upsert(receipts.map(receiptToRow), { onConflict: 'receipt_no' });
    if (error) {
      console.warn('Supabase bulk receipts upsert error:', error.message);
      return { ok: false, error: `payment_receipts bulk upsert: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `payment_receipts bulk upsert: ${msg}` };
  }
}

export async function upsertLogInSupabase(
  log: AuditLogEntry
): Promise<SupabaseOpResult> {
  if (!supabase) return { ok: false };
  try {
    const { error } = await supabase
      .from('reminder_logs')
      .upsert(logToRow(log), { onConflict: 'id' });
    if (error) {
      console.warn('Supabase log upsert error:', error.message);
      return { ok: false, error: `reminder_logs upsert: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `reminder_logs upsert: ${msg}` };
  }
}

export async function bulkUpsertLogsInSupabase(
  logs: AuditLogEntry[]
): Promise<SupabaseOpResult> {
  if (!supabase || logs.length === 0) return { ok: true };
  try {
    const { error } = await supabase
      .from('reminder_logs')
      .upsert(logs.map(logToRow), { onConflict: 'id' });
    if (error) {
      console.warn('Supabase bulk logs upsert error:', error.message);
      return { ok: false, error: `reminder_logs bulk upsert: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `reminder_logs bulk upsert: ${msg}` };
  }
}

export async function clearLogsInSupabase(): Promise<SupabaseOpResult> {
  if (!supabase) return { ok: false };
  try {
    const { error } = await supabase.from('reminder_logs').delete().neq('id', '');
    if (error) {
      console.warn('Supabase clear logs error:', error.message);
      return { ok: false, error: `reminder_logs delete: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `reminder_logs delete: ${msg}` };
  }
}

export async function upsertStudioSettingsInSupabase(
  settings: StudioSettingsPayload
): Promise<SupabaseOpResult> {
  if (!supabase) return { ok: false };
  try {
    const payload: Record<string, unknown> = {
      id: 1,
      gym_name: 'R3 Fitness Studio',
      upi_id: settings.upiId || '',
      admin_pin: settings.adminPin || DEFAULT_ADMIN_PIN,
      pre_expiry_template: settings.templates.pre_expiry || '',
      overdue_template: settings.templates.overdue || '',
      birthday_template: settings.templates.birthday || '',
      festival_template: settings.templates.festival_event || '',
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from('studio_settings').upsert(
      payload,
      { onConflict: 'id' }
    );
    if (error) {
      console.warn('Supabase settings upsert error:', error.message);
      return { ok: false, error: `studio_settings upsert: ${error.message}` };
    }
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return { ok: false, error: `studio_settings upsert: ${msg}` };
  }
}

// ============================================================
// Supabase Realtime Multi-Device Channel ('r3-live-sync')
// ============================================================

export interface R3RealtimeHandlers {
  onMemberUpsert: (member: Member) => void;
  onMemberDelete: (memberId: string) => void;
  onReceiptUpsert: (receipt: PaymentReceipt) => void;
  onReceiptDelete: (receiptNo: string) => void;
  onLogUpsert: (log: AuditLogEntry) => void;
  onLogDelete: (logId: string) => void;
  onSettingsUpdate: (settings: Partial<StudioSettingsPayload>) => void;
  onChannelError?: (message: string) => void;
}

export function subscribeToR3LiveSync(handlers: R3RealtimeHandlers): () => void {
  if (!supabase) {
    return () => {};
  }

  const channel = supabase
    .channel('r3-live-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'members' },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = String((payload.old as Record<string, unknown>)?.id || '');
          if (oldId) handlers.onMemberDelete(oldId);
        } else if (payload.new) {
          handlers.onMemberUpsert(rowToMember(payload.new as Record<string, unknown>));
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'payment_receipts' },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldNo = String(
            (payload.old as Record<string, unknown>)?.receipt_no || ''
          );
          if (oldNo) handlers.onReceiptDelete(oldNo);
        } else if (payload.new) {
          handlers.onReceiptUpsert(rowToReceipt(payload.new as Record<string, unknown>));
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'reminder_logs' },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          const oldId = String((payload.old as Record<string, unknown>)?.id || '');
          if (oldId) handlers.onLogDelete(oldId);
        } else if (payload.new) {
          handlers.onLogUpsert(rowToLog(payload.new as Record<string, unknown>));
        }
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'studio_settings' },
      (payload) => {
        if (payload.new) {
          handlers.onSettingsUpdate(
            rowToSettings(payload.new as Record<string, unknown>)
          );
        }
      }
    )
    .subscribe((status, err) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        handlers.onChannelError?.(
          err?.message || `Realtime channel status: ${status}`
        );
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Uploads a crisp PNG receipt Blob to Supabase Storage bucket 'receipts'
 * at path `${receiptNo}-${Date.now()}.png` and returns the public HTTPS URL.
 */
export async function uploadReceiptPngToStorage(
  receiptNo: string,
  blob: Blob
): Promise<{ ok: boolean; publicUrl?: string; error?: string }> {
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase client is not configured (check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY)',
    };
  }

  const cleanNo = receiptNo.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filePath = `${cleanNo}-${Date.now()}.png`;

  try {
    const { error: uploadError } = await supabase.storage
      .from('receipts')
      .upload(filePath, blob, {
        contentType: 'image/png',
        upsert: true,
      });

    if (uploadError) {
      // If bucket not found, attempt creating the public bucket once and retry
      if (uploadError.message?.toLowerCase().includes('bucket not found')) {
        try {
          const { error: createError } = await supabase.storage.createBucket('receipts', {
            public: true,
          });
          if (!createError) {
            const retry = await supabase.storage.from('receipts').upload(filePath, blob, {
              contentType: 'image/png',
              upsert: true,
            });
            if (!retry.error) {
              const { data } = supabase.storage.from('receipts').getPublicUrl(filePath);
              if (data?.publicUrl) {
                return { ok: true, publicUrl: data.publicUrl };
              }
            }
          }
        } catch {
          // ignore create bucket error and surface original upload error
        }
      }
      return { ok: false, error: uploadError.message };
    }

    const { data } = supabase.storage.from('receipts').getPublicUrl(filePath);
    if (!data?.publicUrl) {
      return { ok: false, error: 'Could not obtain public URL for uploaded receipt image' };
    }

    return { ok: true, publicUrl: data.publicUrl };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Supabase Storage upload failed';
    return { ok: false, error: message };
  }
}

