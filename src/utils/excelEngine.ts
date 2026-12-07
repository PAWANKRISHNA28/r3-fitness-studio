import * as XLSX from 'xlsx';
import { PLAN_MAP, PLAN_TIERS } from '../constants/plans';
import {
  AuditLogEntry,
  AuditLogTemplateType,
  Gender,
  Member,
  MemberActivityStatus,
  MessageTemplates,
  PaymentReceipt,
  PlanTierId,
  ReceiptPaymentStatus,
} from '../types/gym';
import {
  calculateDaysRemaining,
  deriveMemberStatus,
  toLocalIsoDate,
} from './dateAndStatus';

export const DEFAULT_EXCEL_FILENAME = 'R3_Fitness_Studio_Database.xlsx';

export interface ExcelSettings {
  gymName: string;
  upiId: string;
  adminPin?: string;
  templates: MessageTemplates;
}

export interface ParsedExcelData {
  members: Member[];
  auditLogs: AuditLogEntry[];
  receipts: PaymentReceipt[];
  settings?: Partial<ExcelSettings>;
}

/**
 * Normalizes different date formats that can appear in Excel (Excel serial dates,
 * Date objects, YYYY-MM-DD, DD/MM/YYYY, etc.) into a clean local ISO YYYY-MM-DD string.
 */
export function normalizeExcelDate(value: unknown): string {
  if (!value) return toLocalIsoDate();

  if (value instanceof Date) {
    if (!isNaN(value.getTime())) {
      return toLocalIsoDate(value);
    }
  }

  if (typeof value === 'number') {
    // Convert Excel serial date number to JS Date
    const jsDate = new Date(Math.round((value - 25569) * 86400 * 1000));
    if (!isNaN(jsDate.getTime())) {
      return toLocalIsoDate(jsDate);
    }
  }

  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // Handle DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return toLocalIsoDate(parsed);
  }

  return toLocalIsoDate();
}

/**
 * Matches a plan name string from Excel to the closest supported PlanTierId.
 */
export function mapPlanNameToId(planName: string): PlanTierId {
  const normalized = (planName || '').toLowerCase();
  if (normalized.includes('personal') || normalized.includes('pt')) {
    return 'pt_30';
  }
  if (normalized.includes('annual') || normalized.includes('365') || normalized.includes('year')) {
    return 'annual_365';
  }
  if (normalized.includes('3 month') || normalized.includes('90') || normalized.includes('quarter')) {
    return 'month_3';
  }
  if (normalized.includes('1 month') || normalized.includes('30') || normalized.includes('monthly')) {
    return 'month_1';
  }
  if (normalized.includes('custom') || normalized.length > 0) {
    return 'custom';
  }
  return 'month_1';
}

/**
 * Builds the structured 4-sheet Excel Workbook:
 * - Sheet 1: Members
 * - Sheet 2: Reminder_Logs
 * - Sheet 3: Settings
 * - Sheet 4: Payment_Receipts
 */
export function buildExcelWorkbook(
  members: Member[],
  auditLogs: AuditLogEntry[],
  settings: ExcelSettings,
  receipts: PaymentReceipt[] = []
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const now = new Date();

  // 1. Members Sheet
  const memberHeaders = [
    'Member_ID',
    'Name',
    'Status',
    'Gender',
    'Phone',
    'Email',
    'Date_of_Birth',
    'Plan_Name',
    'Fee_INR',
    'Start_Date',
    'Expiry_Date',
    'Days_Remaining',
    'Fee_Status',
  ];

  const memberRows = members.map((m) => {
    const days = calculateDaysRemaining(m.endDate, now);
    const status = deriveMemberStatus(days);
    const statusLabel =
      status === 'active'
        ? 'Fees Paid / Active'
        : status === 'expiring'
        ? 'Renewal Due Soon'
        : 'Fees Overdue';

    return [
      m.id,
      m.name,
      m.status === 'Inactive' ? 'Inactive' : 'Active',
      m.gender || 'Male',
      m.phone,
      m.email || '',
      m.dob || '',
      m.planName,
      m.amount,
      m.startDate,
      m.endDate,
      days,
      statusLabel,
    ];
  });

  const wsMembers = XLSX.utils.aoa_to_sheet([memberHeaders, ...memberRows]);
  wsMembers['!cols'] = [
    { wch: 14 }, // Member_ID
    { wch: 22 }, // Name
    { wch: 12 }, // Status
    { wch: 12 }, // Gender
    { wch: 18 }, // Phone
    { wch: 26 }, // Email
    { wch: 16 }, // Date_of_Birth
    { wch: 26 }, // Plan_Name
    { wch: 12 }, // Fee_INR
    { wch: 14 }, // Start_Date
    { wch: 14 }, // Expiry_Date
    { wch: 16 }, // Days_Remaining
    { wch: 22 }, // Fee_Status
  ];

  // 2. Reminder_Logs Sheet
  const logHeaders = [
    'Log_ID',
    'Member_ID',
    'Member_Name',
    'Phone',
    'Template_Type',
    'Sent_At',
  ];

  const logRows = auditLogs.map((l) => [
    l.id,
    l.memberId,
    l.memberName,
    l.phone,
    l.templateType === 'auto_email_receipt'
      ? 'Auto Email Receipt'
      : l.templateType === 'email_receipt'
      ? 'Email Receipt'
      : l.templateType === 'payment_receipt'
      ? 'Payment Receipt'
      : l.templateType === 'festival_event'
      ? 'Festival / Event Wish'
      : l.templateType === 'birthday'
      ? 'Birthday Wish'
      : l.templateType === 'overdue'
      ? 'Fees Overdue'
      : 'Expiring Today',
    l.timestamp,
  ]);

  const wsLogs = XLSX.utils.aoa_to_sheet([logHeaders, ...logRows]);
  wsLogs['!cols'] = [
    { wch: 18 }, // Log_ID
    { wch: 14 }, // Member_ID
    { wch: 22 }, // Member_Name
    { wch: 18 }, // Phone
    { wch: 22 }, // Template_Type
    { wch: 26 }, // Sent_At
  ];

  // 3. Settings Sheet
  const settingsHeaders = [
    'Gym_Name',
    'UPI_ID',
    'Admin_PIN',
    'Pre_Expiry_Template',
    'Overdue_Template',
    'Birthday_Template',
    'Festival_Event_Template',
  ];

  const settingsRows = [
    [
      settings.gymName || 'R3 Fitness Studio',
      settings.upiId || '',
      settings.adminPin || '202600',
      settings.templates?.pre_expiry || '',
      settings.templates?.overdue || '',
      settings.templates?.birthday || '',
      settings.templates?.festival_event || '',
    ],
  ];

  const wsSettings = XLSX.utils.aoa_to_sheet([settingsHeaders, ...settingsRows]);
  wsSettings['!cols'] = [
    { wch: 24 }, // Gym_Name
    { wch: 28 }, // UPI_ID
    { wch: 16 }, // Admin_PIN
    { wch: 60 }, // Pre_Expiry_Template
    { wch: 60 }, // Overdue_Template
    { wch: 60 }, // Birthday_Template
    { wch: 60 }, // Festival_Event_Template
  ];

  // 4. Receipts Sheet
  const receiptHeaders = [
    'Receipt_No',
    'Receipt_Date_Time',
    'Member_ID',
    'Client_Name',
    'Phone',
    'Email',
    'Chosen_Plan',
    'Validity',
    'Start_Date',
    'Expiry_Date',
    'Sub_Total_INR',
    'Discount_INR',
    'Total_Paid_INR',
    'Payment_Method',
    'Payment_Status',
    'Notes',
    'Payment_Date',
    'Type',
    'Created_At',
  ];

  const receiptRows = receipts.map((r) => {
    const subTotal = typeof r.subTotal === 'number' ? r.subTotal : r.amount;
    const discount = typeof r.discount === 'number' ? r.discount : 0;
    const balanceDue = typeof r.balanceDue === 'number' ? Math.max(0, r.balanceDue) : 0;
    const netTotal = Math.max(0, subTotal - discount - balanceDue);
    return [
      r.receiptNo,
      r.receiptDateTime || '',
      r.memberId,
      r.memberName,
      r.phone,
      r.email || '',
      r.planName,
      r.validityText || '',
      r.startDate,
      r.endDate,
      subTotal,
      discount,
      netTotal,
      r.paymentMethod || 'UPI / GPay',
      r.paymentStatus || 'PAID',
      r.notes ?? '',
      r.paymentDate,
      r.kind === 'renewal'
        ? 'Renewal'
        : r.kind === 'quick_bill'
        ? 'Quick Bill'
        : 'New Enrollment',
      r.createdAt,
    ];
  });

  const wsReceipts = XLSX.utils.aoa_to_sheet([receiptHeaders, ...receiptRows]);
  wsReceipts['!cols'] = [
    { wch: 22 }, // Receipt_No
    { wch: 24 }, // Receipt_Date_Time
    { wch: 14 }, // Member_ID
    { wch: 22 }, // Client_Name
    { wch: 18 }, // Phone
    { wch: 26 }, // Email
    { wch: 26 }, // Chosen_Plan
    { wch: 28 }, // Validity
    { wch: 14 }, // Start_Date
    { wch: 14 }, // Expiry_Date
    { wch: 14 }, // Sub_Total_INR
    { wch: 14 }, // Discount_INR
    { wch: 14 }, // Total_Paid_INR
    { wch: 18 }, // Payment_Method
    { wch: 14 }, // Payment_Status
    { wch: 42 }, // Notes
    { wch: 14 }, // Payment_Date
    { wch: 16 }, // Type
    { wch: 26 }, // Created_At
  ];

  XLSX.utils.book_append_sheet(wb, wsMembers, 'Members');
  XLSX.utils.book_append_sheet(wb, wsLogs, 'Reminder_Logs');
  XLSX.utils.book_append_sheet(wb, wsSettings, 'Settings');
  XLSX.utils.book_append_sheet(wb, wsReceipts, 'Receipts');

  return wb;
}

/**
 * Serializes a workbook to an ArrayBuffer for writing to a file or creating a Blob.
 */
export function exportWorkbookToArrayBuffer(wb: XLSX.WorkBook): ArrayBuffer {
  const buf = XLSX.write(wb, {
    bookType: 'xlsx',
    type: 'array',
  });
  if (buf instanceof ArrayBuffer) {
    return buf;
  }
  const u8 = new Uint8Array(buf);
  return u8.buffer.slice(
    u8.byteOffset,
    u8.byteOffset + u8.byteLength
  ) as ArrayBuffer;
}

/**
 * Downloads the 4-sheet Excel file directly in the browser (fallback for non-FSA browsers).
 */
export function downloadExcelFile(
  members: Member[],
  auditLogs: AuditLogEntry[],
  settings: ExcelSettings,
  fileName = DEFAULT_EXCEL_FILENAME,
  receipts: PaymentReceipt[] = []
): void {
  const wb = buildExcelWorkbook(members, auditLogs, settings, receipts);
  XLSX.writeFile(wb, fileName);
}

/**
 * Parses an uploaded or read .xlsx file buffer into structured application data.
 */
export function parseExcelWorkbook(data: ArrayBuffer | Uint8Array): ParsedExcelData {
  const wb = XLSX.read(data, { type: 'array' });
  const sheetNames = wb.SheetNames;

  // 1. Parse Members sheet (case-insensitive lookup)
  const membersSheetName =
    sheetNames.find((s) => s.toLowerCase() === 'members') || sheetNames[0];
  const membersSheet = membersSheetName ? wb.Sheets[membersSheetName] : null;

  const parsedMembers: Member[] = [];
  if (membersSheet) {
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(membersSheet, {
      defval: '',
    });

    rawRows.forEach((row, idx) => {
      const name = String(row['Name'] || row['name'] || '').trim();
      if (!name) return; // Skip blank rows

      const id = String(
        row['Member_ID'] ||
          row['Member ID'] ||
          row['member_id'] ||
          row['id'] ||
          `R3-${1001 + idx}`
      ).trim();

      const genderRaw = String(
        row['Gender'] ||
          row['gender'] ||
          row['Sex'] ||
          row['sex'] ||
          ''
      ).trim().toLowerCase();
      let gender: Gender = 'Male';
      if (genderRaw === 'female' || genderRaw === 'f') {
        gender = 'Female';
      } else if (genderRaw === 'other' || genderRaw === 'o') {
        gender = 'Other';
      } else {
        gender = 'Male';
      }

      const statusRaw = String(
        row['Status'] ||
          row['status'] ||
          row['Member_Status'] ||
          row['Member Status'] ||
          row['Standing'] ||
          row['standing'] ||
          ''
      ).trim().toLowerCase();
      const status: MemberActivityStatus =
        statusRaw === 'inactive' || statusRaw === 'stopped' || statusRaw === 'left'
          ? 'Inactive'
          : 'Active';

      const phone = String(row['Phone'] || row['phone'] || '').trim();
      const emailRaw = String(
        row['Email'] ||
          row['email'] ||
          row['Email_Address'] ||
          row['Email Address'] ||
          ''
      ).trim();
      const email = emailRaw || undefined;

      const dobRaw =
        row['Date_of_Birth'] ||
        row['Date of Birth'] ||
        row['date_of_birth'] ||
        row['DOB'] ||
        row['dob'] ||
        row['Birth_Date'] ||
        row['Birth Date'];
      const dob = dobRaw ? normalizeExcelDate(dobRaw) : undefined;

      const planNameRaw = String(
        row['Plan_Name'] || row['Plan Name'] || row['plan_name'] || ''
      ).trim();
      const planId = mapPlanNameToId(planNameRaw);
      const matchedPlan = PLAN_MAP[planId] || PLAN_TIERS[0];
      const planName = planNameRaw || matchedPlan.label;

      const customDays = Number(
        row['Custom_Days'] || row['Custom Days'] || row['customDurationDays']
      );
      const customDurationDays =
        Number.isFinite(customDays) && customDays > 0 ? customDays : undefined;

      const feeRaw = Number(
        row['Fee_INR'] ||
          row['Fee INR'] ||
          row['fee_inr'] ||
          row['Fee'] ||
          row['amount'] ||
          matchedPlan.defaultAmount
      );
      const amount = Number.isFinite(feeRaw) && feeRaw > 0 ? feeRaw : matchedPlan.defaultAmount;

      const startDate = normalizeExcelDate(
        row['Start_Date'] || row['Start Date'] || row['start_date']
      );
      const endDate = normalizeExcelDate(
        row['Expiry_Date'] || row['Expiry Date'] || row['expiry_date'] || row['End_Date']
      );

      parsedMembers.push({
        id,
        name,
        status,
        gender,
        phone,
        email,
        dob,
        planId,
        planName,
        customDurationDays,
        amount,
        startDate,
        endDate,
        lastPaymentDate: startDate,
        lastPaymentAmount: amount,
      });
    });
  }

  // 2. Parse Reminder_Logs sheet
  const logsSheetName = sheetNames.find(
    (s) => s.toLowerCase() === 'reminder_logs' || s.toLowerCase() === 'reminder logs'
  );
  const logsSheet = logsSheetName ? wb.Sheets[logsSheetName] : null;
  const parsedLogs: AuditLogEntry[] = [];

  if (logsSheet) {
    const rawLogs = XLSX.utils.sheet_to_json<Record<string, unknown>>(logsSheet, {
      defval: '',
    });

    rawLogs.forEach((row, idx) => {
      const logId = String(
        row['Log_ID'] || row['Log ID'] || row['log_id'] || `LOG-${Date.now()}-${idx}`
      ).trim();
      const memberId = String(row['Member_ID'] || row['Member ID'] || '').trim();
      const memberName = String(row['Member_Name'] || row['Member Name'] || '').trim();
      const phone = String(row['Phone'] || row['phone'] || '').trim();
      const templateRaw = String(row['Template_Type'] || row['Template Type'] || '').toLowerCase();
      const templateType: AuditLogTemplateType =
        templateRaw.includes('auto email')
          ? 'auto_email_receipt'
          : templateRaw.includes('email')
          ? 'email_receipt'
          : templateRaw.includes('receipt')
          ? 'payment_receipt'
          : templateRaw.includes('festival') || templateRaw.includes('event')
          ? 'festival_event'
          : templateRaw.includes('birthday')
          ? 'birthday'
          : templateRaw.includes('overdue')
          ? 'overdue'
          : 'pre_expiry';
      const timestamp = String(
        row['Sent_At'] || row['Sent At'] || row['timestamp'] || new Date().toISOString()
      );

      parsedLogs.push({
        id: logId,
        memberId,
        memberName,
        phone,
        templateType,
        amount: 0,
        upiId: '',
        message: '',
        timestamp,
      });
    });
  }

  // 3. Parse Settings sheet
  const settingsSheetName = sheetNames.find((s) => s.toLowerCase() === 'settings');
  const settingsSheet = settingsSheetName ? wb.Sheets[settingsSheetName] : null;
  const parsedSettings: Partial<ExcelSettings> = {};

  if (settingsSheet) {
    const rawSettings = XLSX.utils.sheet_to_json<Record<string, unknown>>(settingsSheet, {
      defval: '',
    });

    if (rawSettings.length > 0) {
      const firstRow = rawSettings[0];
      if (firstRow['Gym_Name'] !== undefined) {
        parsedSettings.gymName = String(firstRow['Gym_Name']).trim();
      }
      if (firstRow['UPI_ID'] !== undefined) {
        parsedSettings.upiId = String(firstRow['UPI_ID']).trim();
      }
      const rawPin = String(
        firstRow['Admin_PIN'] ??
          firstRow['Admin_Pin'] ??
          firstRow['Admin PIN'] ??
          firstRow['PIN'] ??
          ''
      ).trim();
      if (/^\d{6}$/.test(rawPin)) {
        parsedSettings.adminPin = rawPin;
      }
      const preExpiry = String(firstRow['Pre_Expiry_Template'] || '').trim();
      const overdue = String(firstRow['Overdue_Template'] || '').trim();
      const birthday = String(firstRow['Birthday_Template'] || '').trim();
      const festivalEvent = String(
        firstRow['Festival_Event_Template'] ||
          firstRow['Festival Event Template'] ||
          firstRow['Festival_Template'] ||
          firstRow['Festival'] ||
          ''
      ).trim();
      if (preExpiry || overdue || birthday || festivalEvent) {
        parsedSettings.templates = {
          pre_expiry: preExpiry || '',
          overdue: overdue || '',
          birthday: birthday || '',
          festival_event: festivalEvent || '',
        };
      }
    }
  }

  // 4. Parse Payment_Receipts sheet
  const receiptsSheetName = sheetNames.find(
    (s) =>
      s.toLowerCase() === 'payment_receipts' ||
      s.toLowerCase() === 'payment receipts' ||
      s.toLowerCase() === 'receipts'
  );
  const receiptsSheet = receiptsSheetName ? wb.Sheets[receiptsSheetName] : null;
  const parsedReceipts: PaymentReceipt[] = [];

  if (receiptsSheet) {
    const rawReceipts = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      receiptsSheet,
      { defval: '' }
    );

    rawReceipts.forEach((row, idx) => {
      const receiptNo = String(
        row['Receipt_No'] || row['Receipt No'] || row['receipt_no'] || ''
      ).trim();
      const memberName = String(
        row['Client_Name'] ||
          row['Client Name'] ||
          row['Member_Name'] ||
          row['Member Name'] ||
          row['Name'] ||
          ''
      ).trim();
      if (!receiptNo && !memberName) return;

      const memberId = String(
        row['Member_ID'] || row['Member ID'] || row['member_id'] || ''
      ).trim();
      const phone = String(row['Phone'] || row['phone'] || '').trim();
      const emailRaw = String(
        row['Email'] ||
          row['email'] ||
          row['Email_Address'] ||
          row['Email Address'] ||
          ''
      ).trim();
      const email = emailRaw || undefined;
      const planName = String(
        row['Chosen_Plan'] ||
          row['Chosen Plan'] ||
          row['Plan_Name'] ||
          row['Plan Name'] ||
          row['plan_name'] ||
          'Membership Plan'
      ).trim();
      const totalRaw = Number(
        row['Total_Paid_INR'] ??
          row['Amount_INR'] ??
          row['Amount INR'] ??
          row['Amount'] ??
          row['amount'] ??
          0
      );
      const subTotalRaw = Number(
        row['Sub_Total_INR'] ?? row['Sub Total'] ?? totalRaw
      );
      const discountRaw = Number(row['Discount_INR'] ?? row['Discount'] ?? 0);

      const subTotal =
        Number.isFinite(subTotalRaw) && subTotalRaw >= 0
          ? subTotalRaw
          : Number.isFinite(totalRaw) && totalRaw >= 0
          ? totalRaw
          : 0;
      const discount =
        Number.isFinite(discountRaw) && discountRaw >= 0 ? discountRaw : 0;
      const amount =
        Number.isFinite(totalRaw) && totalRaw >= 0
          ? totalRaw
          : Math.max(0, subTotal - discount);

      const startDate = normalizeExcelDate(
        row['Start_Date'] || row['Start Date'] || row['start_date']
      );
      const endDate = normalizeExcelDate(
        row['Expiry_Date'] || row['Expiry Date'] || row['End_Date'] || row['end_date']
      );
      const paymentDate = normalizeExcelDate(
        row['Payment_Date'] || row['Payment Date'] || row['payment_date'] || startDate
      );
      const validityText = String(row['Validity'] || '').trim() || undefined;
      const receiptDateTime =
        String(row['Receipt_Date_Time'] || row['Receipt Date Time'] || '').trim() ||
        undefined;
      const paymentMethod =
        String(row['Payment_Method'] || row['Payment Method'] || '').trim() ||
        'UPI / GPay';
      const statusRaw = String(
        row['Payment_Status'] || row['Status'] || 'PAID'
      )
        .trim()
        .toUpperCase();
      const paymentStatus: ReceiptPaymentStatus = statusRaw.includes('PARTIAL')
        ? 'PARTIAL'
        : statusRaw.includes('PENDING')
        ? 'PENDING'
        : 'PAID';
      const notesRaw = row['Notes'] ?? row['notes'];
      const notes = notesRaw !== undefined && notesRaw !== '' ? String(notesRaw) : undefined;
      const typeRaw = String(row['Type'] || row['kind'] || '').toLowerCase();
      const kind: 'new' | 'renewal' = typeRaw.includes('renew') ? 'renewal' : 'new';
      const createdAt = String(
        row['Created_At'] || row['Created At'] || new Date().toISOString()
      );

      parsedReceipts.push({
        receiptNo:
          receiptNo ||
          `R3-REC-${paymentDate.replace(/-/g, '')}-${String(idx + 1).padStart(3, '0')}`,
        memberId,
        memberName,
        phone,
        email,
        planName,
        subTotal,
        discount,
        amount,
        startDate,
        endDate,
        validityText,
        paymentDate,
        receiptDateTime,
        paymentMethod,
        paymentStatus,
        notes,
        kind,
        createdAt,
      });
    });
  }

  return {
    members: parsedMembers,
    auditLogs: parsedLogs,
    receipts: parsedReceipts,
    settings: parsedSettings,
  };
}

/**
 * Checks whether the browser natively supports the File System Access API.
 */
export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.showOpenFilePicker === 'function' &&
    typeof window.showSaveFilePicker === 'function'
  );
}

// Concurrency-safe write queue for writing to FileSystemFileHandle
let writeLockPromise = Promise.resolve();

/**
 * Writes the multi-sheet Excel workbook to a linked local file handle with sequential locking.
 */
export async function writeWorkbookToFileHandle(
  fileHandle: FileSystemFileHandle,
  wb: XLSX.WorkBook
): Promise<void> {
  const arrayBuffer = exportWorkbookToArrayBuffer(wb);

  // Queue write after any currently running write
  writeLockPromise = writeLockPromise
    .catch(() => {})
    .then(async () => {
      const blob = new Blob([arrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
    });

  return writeLockPromise;
}

/**
 * Reads and parses the workbook from an active local FileSystemFileHandle.
 */
export async function readWorkbookFromFileHandle(
  fileHandle: FileSystemFileHandle
): Promise<ParsedExcelData> {
  const file = await fileHandle.getFile();
  const buffer = await file.arrayBuffer();
  return parseExcelWorkbook(buffer);
}
