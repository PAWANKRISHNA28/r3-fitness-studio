export type PlanTierId =
  | 'month_1'
  | 'month_3'
  | 'annual_365'
  | 'pt_30'
  | 'custom';

export interface PlanTier {
  id: PlanTierId;
  label: string;
  shortLabel: string;
  durationDays: number;
  defaultAmount: number;
  presetAmounts?: number[];
  description?: string;
}

export type MemberStatus = 'active' | 'expiring' | 'expired';

export type MemberActivityStatus = 'Active' | 'Inactive';

export type Gender = 'Male' | 'Female' | 'Other';

export type FilterKey =
  | 'all'
  | 'status_active'
  | 'inactive'
  | 'expiring_today'
  | 'active'
  | 'expiring'
  | 'expired'
  | 'dues'
  | 'birthday'
  | 'male'
  | 'female';

export interface Member {
  id: string;
  name: string;
  phone: string;
  email?: string;
  dob?: string; // YYYY-MM-DD (optional)
  gender?: Gender;
  status?: MemberActivityStatus; // 'Active' | 'Inactive', defaults to 'Active'
  planId: PlanTierId;
  planName: string;
  customDurationDays?: number;
  amount: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  lastPaymentDate: string; // YYYY-MM-DD
  lastPaymentAmount: number;
  notes?: string;
}

export interface EnrichedMember extends Member {
  status: MemberActivityStatus; // 'Active' | 'Inactive'
  feeStatus: MemberStatus; // 'active' | 'expiring' | 'expired'
  daysRemaining: number;
  isBirthdayToday: boolean;
}

export type TemplateType = 'pre_expiry' | 'overdue' | 'birthday' | 'festival_event';

export type AuditLogTemplateType =
  | TemplateType
  | 'payment_receipt'
  | 'email_receipt'
  | 'auto_email_receipt';

export interface MessageTemplates {
  pre_expiry: string;
  overdue: string;
  birthday: string;
  festival_event: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO timestamp
  memberId: string;
  memberName: string;
  phone: string;
  templateType: AuditLogTemplateType;
  amount: number;
  upiId: string;
  message: string;
}

export type PaymentMethod = 'UPI / GPay' | 'Cash' | 'Card' | 'Bank Transfer' | string;

export type ReceiptPaymentStatus = 'PAID' | 'PARTIAL' | 'PENDING';

export interface PaymentReceipt {
  receiptNo: string; // e.g. R3-REC-YYYYMMDD-001
  memberId: string;
  memberName: string;
  phone: string;
  email?: string;
  planName: string;
  subTotal?: number; // defaults to amount if absent on legacy records
  discount?: number; // defaults to 0
  balanceDue?: number; // optional remaining balance due
  amount: number; // Net Total Amount Paid = max(0, subTotal - discount - balanceDue)
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  validityText?: string; // customizable display e.g. "18 Nov 2026 to 18 Dec 2026"
  paymentDate: string; // YYYY-MM-DD
  receiptDateTime?: string; // editable receipt date & time display
  paymentMethod?: PaymentMethod; // defaults to 'UPI / GPay'
  paymentStatus?: ReceiptPaymentStatus; // defaults to 'PAID'
  notes?: string; // custom footer / GST / studio address note
  kind: 'new' | 'renewal' | 'quick_bill';
  createdAt: string; // ISO timestamp
}

export interface WhatsAppConnectionState {
  isConnected: boolean;
  connectedPhone?: string;
  connectedAt?: string;
  method: 'qr_web' | 'server_gateway';
  serverUrl?: string;
  apiKey?: string;
  autoDirectSend?: boolean;
}

export type WhatsAppDispatchMode = 'desktop' | 'web_popup' | 'web' | 'app';

export interface PaymentRecord {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  date: string; // YYYY-MM-DD
  planName: string;
  kind: 'new' | 'renewal';
}

