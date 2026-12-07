import emailjs from '@emailjs/browser';
import { toBlob, toJpeg } from 'html-to-image';
import { uploadReceiptPngToStorage } from '../lib/supabase';
import { PaymentReceipt, ReceiptPaymentStatus } from '../types/gym';
import { formatDisplayDate, toLocalIsoDate } from './dateAndStatus';
import { isMobileDevice } from './whatsapp';

export const DEFAULT_RECEIPT_FOOTER = 'THANK YOU FOR TRAINING WITH US! 💪';

export const PAYMENT_METHOD_OPTIONS = [
  'UPI / GPay',
  'Cash',
  'Card',
  'Bank Transfer',
] as const;

export interface NormalizedPaymentReceipt extends PaymentReceipt {
  subTotal: number;
  discount: number;
  balanceDue: number;
  amount: number;
  validityText: string;
  receiptDateTime: string;
  paymentMethod: string;
  paymentStatus: ReceiptPaymentStatus;
  notes: string;
}

/**
 * Formats an ISO timestamp or YYYY-MM-DD string into a clean receipt date & time label.
 */
export function formatReceiptDateTime(isoOrDate?: string): string {
  const dt = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(dt.getTime())) {
    return formatDisplayDate(toLocalIsoDate());
  }
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Normalizes any legacy or newly created receipt so all editable fields have safe defaults.
 */
export function normalizeReceipt(receipt: PaymentReceipt): NormalizedPaymentReceipt {
  const subTotal =
    typeof receipt.subTotal === 'number' && Number.isFinite(receipt.subTotal)
      ? Math.max(0, receipt.subTotal)
      : Math.max(0, receipt.amount || 0);
  const discount =
    typeof receipt.discount === 'number' && Number.isFinite(receipt.discount)
      ? Math.max(0, receipt.discount)
      : 0;
  const balanceDue =
    typeof receipt.balanceDue === 'number' && Number.isFinite(receipt.balanceDue)
      ? Math.max(0, receipt.balanceDue)
      : 0;
  const amount = Math.max(0, subTotal - discount - balanceDue);
  const defaultValidity = `${formatDisplayDate(receipt.startDate)} to ${formatDisplayDate(receipt.endDate)}`;

  return {
    ...receipt,
    subTotal,
    discount,
    balanceDue,
    amount,
    validityText: (receipt.validityText || '').trim() || defaultValidity,
    receiptDateTime:
      (receipt.receiptDateTime || '').trim() ||
      formatReceiptDateTime(receipt.createdAt || receipt.paymentDate),
    paymentMethod: (receipt.paymentMethod || '').trim() || 'UPI / GPay',
    paymentStatus: receipt.paymentStatus || 'PAID',
    notes:
      receipt.notes !== undefined
        ? receipt.notes
        : DEFAULT_RECEIPT_FOOTER,
  };
}

/**
 * Generates a sequential official receipt number: R3-REC-YYYYMMDD-XXX
 */
export function generateReceiptNo(
  existingReceipts: PaymentReceipt[],
  paymentDateIso?: string
): string {
  const dateIso = paymentDateIso || toLocalIsoDate();
  const compactDate = dateIso.replace(/-/g, '');
  const prefix = `R3-REC-${compactDate}-`;

  let maxSeq = 0;
  for (const rec of existingReceipts) {
    if (rec.receiptNo.startsWith(prefix)) {
      const seqPart = Number(rec.receiptNo.slice(prefix.length));
      if (Number.isFinite(seqPart) && seqPart > maxSeq) {
        maxSeq = seqPart;
      }
    }
  }

  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return `${prefix}${nextSeq}`;
}

/**
 * Generates a unique Quick Bill / Receipt Number: R3-BILL-YYYYMMDD-XXXX
 */
export function generateBillNo(
  existingReceipts: PaymentReceipt[],
  billDateIso?: string
): string {
  const dateIso = billDateIso || toLocalIsoDate();
  const compactDate = dateIso.replace(/-/g, '');
  const prefix = `R3-BILL-${compactDate}-`;

  const existingSet = new Set(existingReceipts.map((r) => r.receiptNo));
  let maxSeq = 0;
  for (const rec of existingReceipts) {
    if (rec.receiptNo.startsWith(prefix)) {
      const seqPart = Number(rec.receiptNo.slice(prefix.length));
      if (Number.isFinite(seqPart) && seqPart > maxSeq) {
        maxSeq = seqPart;
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  let candidate = `${prefix}${String(candidateSeq).padStart(4, '0')}`;
  while (existingSet.has(candidate)) {
    candidateSeq += 1;
    candidate = `${prefix}${String(candidateSeq).padStart(4, '0')}`;
  }
  return candidate;
}

/**
 * Formats a concise, branded WhatsApp bill summary for Quick Bill dispatch.
 */
export function buildQuickBillWhatsAppMessage(receipt: PaymentReceipt): string {
  const r = normalizeReceipt(receipt);
  const formattedTotal = r.amount.toLocaleString('en-IN');
  const statusLabel =
    r.paymentStatus === 'PAID'
      ? 'PAID ✅'
      : r.paymentStatus === 'PARTIAL'
      ? 'PARTIAL PAYMENT ⏳'
      : 'PENDING ⏳';

  const lines = [
    '🧾 *R3 FITNESS STUDIO — OFFICIAL BILL / RECEIPT*',
    `Bill No: ${r.receiptNo}`,
    `Date: ${r.receiptDateTime}`,
    `Customer: ${r.memberName}`,
    `Phone: ${r.phone || '—'}`,
  ];

  if (r.email) {
    lines.push(`Email: ${r.email}`);
  }

  lines.push(`Item / Service: ${r.planName}`);

  if (r.validityText && r.validityText !== 'N/A' && r.validityText !== '—') {
    lines.push(`Period: ${r.validityText}`);
  }

  if (r.discount > 0 || r.balanceDue > 0) {
    lines.push(`Sub Total: ₹${r.subTotal.toLocaleString('en-IN')}`);
  }
  if (r.discount > 0) {
    lines.push(`Discount: -₹${r.discount.toLocaleString('en-IN')}`);
  }
  lines.push(`*Total Paid: ₹${formattedTotal}*`);
  if (r.balanceDue > 0) {
    lines.push(`Balance Due: ₹${r.balanceDue.toLocaleString('en-IN')}`);
  }

  lines.push(
    `Payment Mode: ${r.paymentMethod}`,
    `Status: ${statusLabel}`
  );

  if (r.notes.trim()) {
    lines.push('', r.notes.trim());
  }

  return lines.join('\n');
}

/**
 * Formats the official WhatsApp receipt message with full edited breakdown.
 */
export function buildReceiptWhatsAppMessage(receipt: PaymentReceipt): string {
  const r = normalizeReceipt(receipt);
  const formattedSubTotal = r.subTotal.toLocaleString('en-IN');
  const formattedDiscount = r.discount.toLocaleString('en-IN');
  const formattedTotal = r.amount.toLocaleString('en-IN');
  const statusLabel =
    r.paymentStatus === 'PAID'
      ? 'PAID ✅'
      : r.paymentStatus === 'PARTIAL'
      ? 'PARTIAL PAYMENT ⏳'
      : 'PENDING ⏳';

  const lines = [
    '🧾 *R3 FITNESS STUDIO — OFFICIAL PAYMENT RECEIPT*',
    `Receipt No: ${r.receiptNo}`,
    `Date & Time: ${r.receiptDateTime}`,
    `Client Name: ${r.memberName}`,
    `Phone: ${r.phone}`,
  ];

  if (r.email) {
    lines.push(`Email: ${r.email}`);
  }

  lines.push(
    `Chosen Plan: ${r.planName}`,
    `Validity: ${r.validityText}`,
    `Sub Total: ₹${formattedSubTotal}`,
    `Discount: ₹${formattedDiscount}`,
    `*Total Amount Paid: ₹${formattedTotal}*`,
    `Payment Method: ${r.paymentMethod}`,
    `Status: ${statusLabel}`
  );

  if (r.notes.trim()) {
    lines.push('', r.notes.trim());
  }

  return lines.join('\n');
}

/**
 * Formats the Email Receipt subject line.
 */
export function buildReceiptEmailSubject(receipt: PaymentReceipt): string {
  return `Official Payment Receipt (${receipt.receiptNo}) — R3 Fitness Studio`;
}

/**
 * Formats the plain-text Email Receipt body with full customized breakdown.
 */
export function buildReceiptEmailBody(receipt: PaymentReceipt): string {
  const r = normalizeReceipt(receipt);
  const formattedSubTotal = r.subTotal.toLocaleString('en-IN');
  const formattedDiscount = r.discount.toLocaleString('en-IN');
  const formattedTotal = r.amount.toLocaleString('en-IN');

  const lines = [
    'R3 FITNESS STUDIO — OFFICIAL PAYMENT RECEIPT',
    '==================================================',
    '',
    `Receipt No:         ${r.receiptNo}`,
    `Date & Time:        ${r.receiptDateTime}`,
    `Client Name:        ${r.memberName}`,
    `Phone No:           ${r.phone}`,
  ];

  if (r.email) {
    lines.push(`Email ID:           ${r.email}`);
  }

  lines.push(
    `Chosen Plan:        ${r.planName}`,
    `Validity Period:    ${r.validityText}`,
    '',
    'PAYMENT SUMMARY',
    '--------------------------------------------------',
    `Sub Total:          ₹${formattedSubTotal}`,
    `Discount:           ₹${formattedDiscount}`,
    `Total Amount Paid:  ₹${formattedTotal}`,
    `Payment Method:     ${r.paymentMethod}`,
    `Payment Status:     ${r.paymentStatus}`,
    '=================================================='
  );

  if (r.notes.trim()) {
    lines.push('', r.notes.trim());
  }

  lines.push('', 'This is an official digitally generated receipt from R3 Fitness Studio.');
  return lines.join('\n');
}

/**
 * Builds a clean pre-filled mailto: URI for sending the payment receipt via email.
 * Leaves the recipient blank if the member has no saved email so staff can type it in.
 */
export function buildReceiptMailtoUrl(receipt: PaymentReceipt): string {
  const recipient = (receipt.email || '').trim();
  const subject = encodeURIComponent(buildReceiptEmailSubject(receipt));
  const body = encodeURIComponent(buildReceiptEmailBody(receipt));
  return `mailto:${recipient}?subject=${subject}&body=${body}`;
}

/**
 * Launches the system email client via a hidden anchor click without opening a blank browser tab.
 */
export function openReceiptEmail(receipt: PaymentReceipt): void {
  if (typeof window === 'undefined') return;
  const mailtoUrl = buildReceiptMailtoUrl(receipt);

  try {
    const link = document.createElement('a');
    link.href = mailtoUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      try {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
      } catch {
        // ignore
      }
    }, 200);
  } catch {
    window.location.href = mailtoUrl;
  }
}

/**
 * Helper to draw a rounded rectangle path on a 2D canvas context.
 */
function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Loads an image safely for HTML5 Canvas rendering.
 */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Truncates text gracefully if it exceeds maxWidth on the canvas.
 */
function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'left'
): void {
  ctx.textAlign = align;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  let truncated = text;
  while (truncated.length > 3 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  ctx.fillText(`${truncated}…`, x, y);
}

/**
 * Wraps multi-line centered footer text cleanly on the canvas.
 */
function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const result: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const next = `${current} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        result.push(current);
        current = words[i];
      }
    }
    result.push(current);
  }

  return result.slice(0, maxLines);
}

/**
 * Returns the standardized receipt PNG filename: R3-Receipt-{receiptNo}.png
 */
export function getReceiptFileName(receiptNo: string): string {
  const safeNo = (receiptNo || 'Official').replace(/[^a-zA-Z0-9-_]/g, '');
  return `R3-Receipt-${safeNo || 'Official'}.png`;
}

/**
 * Renders the branded R3 Fitness Studio Digital Payment Receipt onto an
 * HTML5 Canvas (860x1280, crisp 2x scale) and resolves a PNG Blob.
 */
export async function renderReceiptCanvasBlob(receipt: PaymentReceipt): Promise<Blob> {
  const r = normalizeReceipt(receipt);
  const width = 860;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context');
  }

  // 1. Pitch Black outer background
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  // Ambient Deep Burgundy radial glow at top
  const glow = ctx.createRadialGradient(width / 2, 120, 40, width / 2, 180, 520);
  glow.addColorStop(0, 'rgba(109, 0, 26, 0.5)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // 2. Main Receipt Card Container (#0D0D0D with Deep Burgundy border)
  const cardX = 44;
  const cardY = 44;
  const cardW = width - 88;
  const cardH = height - 88;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#0D0D0D';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#6D001A';
  ctx.stroke();

  // Top Deep Burgundy Gradient Bar clipped inside card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.clip();
  const barGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  barGrad.addColorStop(0, '#6D001A');
  barGrad.addColorStop(0.5, '#A30027');
  barGrad.addColorStop(1, '#6D001A');
  ctx.fillStyle = barGrad;
  ctx.fillRect(cardX, cardY, cardW, 12);
  ctx.restore();

  // 3. Circular White-Backed R3 Monogram Logo
  const logoImg = await loadImage('/r3-logo.png');
  const logoRadius = 48;
  const logoCenterX = width / 2;
  const logoCenterY = 134;

  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#8A0021';
  ctx.stroke();
  ctx.clip();

  if (logoImg) {
    const innerDim = logoRadius * 1.5;
    const scale = Math.min(innerDim / logoImg.width, innerDim / logoImg.height);
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(
      logoImg,
      logoCenterX - drawW / 2,
      logoCenterY - drawH / 2,
      drawW,
      drawH
    );
  } else {
    ctx.fillStyle = '#6D001A';
    ctx.font = '900 36px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R3', logoCenterX, logoCenterY + 2);
  }
  ctx.restore();

  // Studio Title
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('R3 FITNESS STUDIO', width / 2, 224);

  // OFFICIAL PAYMENT RECEIPT Burgundy Ribbon Badge
  const ribbonW = 326;
  const ribbonH = 36;
  const ribbonX = width / 2 - ribbonW / 2;
  const ribbonY = 242;
  drawRoundedRect(ctx, ribbonX, ribbonY, ribbonW, ribbonH, 18);
  ctx.fillStyle = '#6D001A';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#FF99AC';
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('OFFICIAL PAYMENT RECEIPT', width / 2, ribbonY + 23);

  // Meta Row: Receipt No & Date/Time
  const leftX = cardX + 44;
  const rightX = cardX + cardW - 44;
  const innerW = cardW - 88;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftX, 304);
  ctx.lineTo(rightX, 304);
  ctx.stroke();

  ctx.fillStyle = '#A3A3A3';
  ctx.font = '600 13px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RECEIPT NO.', leftX, 338);
  ctx.textAlign = 'right';
  ctx.fillText('DATE & TIME', rightX, 338);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  drawFittedText(ctx, r.receiptNo, leftX, 366, innerW * 0.48, 'left');
  drawFittedText(ctx, r.receiptDateTime, rightX, 366, innerW * 0.48, 'right');

  // 4. Structured Client & Plan Rows Box
  const rowsBoxY = 396;
  const structuredRows: [string, string, boolean?][] = [
    ['CLIENT NAME', r.memberName, false],
    ['PHONE NO', r.phone, false],
    ['EMAIL ID', r.email || '—', false],
    ['CHOSEN PLAN', r.planName, false],
    ['VALIDITY', r.validityText, true],
  ];
  const rowHeight = 62;
  const rowsBoxH = structuredRows.length * rowHeight;

  drawRoundedRect(ctx, leftX, rowsBoxY, innerW, rowsBoxH, 20);
  ctx.fillStyle = '#141414';
  ctx.fill();
  ctx.strokeStyle = '#262626';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  structuredRows.forEach(([label, val, highlight], idx) => {
    const rowTop = rowsBoxY + idx * rowHeight;
    const baseline = rowTop + 38;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftX + 24, rowTop);
      ctx.lineTo(rightX - 24, rowTop);
      ctx.stroke();
    }

    ctx.fillStyle = '#A3A3A3';
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, leftX + 24, baseline);

    ctx.fillStyle = highlight ? '#FF99AC' : '#FFFFFF';
    ctx.font =
      idx === 1 || idx === 4
        ? '700 18px "JetBrains Mono", monospace'
        : '700 19px Inter, system-ui, sans-serif';
    drawFittedText(ctx, val, rightX - 24, baseline, innerW - 220, 'right');
  });

  // 5. Highlighted Burgundy PAYMENT SUMMARY Box
  const sumY = rowsBoxY + rowsBoxH + 28;
  const sumH = 224;

  drawRoundedRect(ctx, leftX, sumY, innerW, sumH, 22);
  const sumGrad = ctx.createLinearGradient(leftX, sumY, rightX, sumY + sumH);
  sumGrad.addColorStop(0, 'rgba(109, 0, 26, 0.55)');
  sumGrad.addColorStop(1, 'rgba(20, 10, 14, 0.95)');
  ctx.fillStyle = sumGrad;
  ctx.fill();
  ctx.strokeStyle = '#8A0021';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FF99AC';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('PAYMENT SUMMARY', leftX + 26, sumY + 34);

  // Sub Total row
  ctx.fillStyle = '#D4D4D4';
  ctx.font = '600 17px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SUB TOTAL', leftX + 26, sumY + 76);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`₹${r.subTotal.toLocaleString('en-IN')}`, rightX - 26, sumY + 76);

  // Discount row
  ctx.fillStyle = '#D4D4D4';
  ctx.font = '600 17px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOUNT', leftX + 26, sumY + 116);
  ctx.fillStyle = r.discount > 0 ? '#34D399' : '#A3A3A3';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    r.discount > 0 ? `- ₹${r.discount.toLocaleString('en-IN')}` : '₹0',
    rightX - 26,
    sumY + 116
  );

  // Summary divider
  ctx.strokeStyle = 'rgba(255, 153, 172, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftX + 24, sumY + 140);
  ctx.lineTo(rightX - 24, sumY + 140);
  ctx.stroke();

  // Bold TOTAL AMOUNT PAID row
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    r.balanceDue > 0 ? 'AMOUNT PAID (BAL DUE ₹' + r.balanceDue.toLocaleString('en-IN') + ')' : 'TOTAL AMOUNT PAID',
    leftX + 26,
    sumY + 190
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`₹${r.amount.toLocaleString('en-IN')}`, rightX - 26, sumY + 194);

  // 6. Status Pill Badge & Payment Method Pill Row
  const statusRowY = sumY + sumH + 26;
  const pillH = 48;

  const isPaid = r.paymentStatus === 'PAID';
  const isPartial = r.paymentStatus === 'PARTIAL';
  const statusText = isPaid ? 'PAID ✓' : isPartial ? 'PARTIAL' : 'PENDING';
  const statusBg = isPaid
    ? 'rgba(16, 185, 129, 0.18)'
    : isPartial
    ? 'rgba(245, 158, 11, 0.18)'
    : 'rgba(244, 63, 94, 0.2)';
  const statusStroke = isPaid ? '#10B981' : isPartial ? '#F59E0B' : '#F43F5E';
  const statusColor = isPaid ? '#34D399' : isPartial ? '#FBBF24' : '#FDA4AF';

  const statusW = 166;
  drawRoundedRect(ctx, leftX, statusRowY, statusW, pillH, 24);
  ctx.fillStyle = statusBg;
  ctx.fill();
  ctx.strokeStyle = statusStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = statusColor;
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, leftX + statusW / 2, statusRowY + 30);

  // Payment Method Pill
  const methodLabel = `VIA ${r.paymentMethod.toUpperCase()}`;
  ctx.font = '700 15px "JetBrains Mono", monospace';
  const measuredMethodW = Math.min(innerW - statusW - 20, Math.max(190, ctx.measureText(methodLabel).width + 48));
  const methodX = rightX - measuredMethodW;
  drawRoundedRect(ctx, methodX, statusRowY, measuredMethodW, pillH, 24);
  ctx.fillStyle = '#141414';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  drawFittedText(
    ctx,
    methodLabel,
    methodX + measuredMethodW / 2,
    statusRowY + 30,
    measuredMethodW - 24,
    'center'
  );

  // 7. Custom Footer Message
  const footerStartY = statusRowY + pillH + 54;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 17px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  const footerLines = wrapTextLines(
    ctx,
    r.notes.trim() || DEFAULT_RECEIPT_FOOTER,
    innerW - 20,
    3
  );
  footerLines.forEach((line, idx) => {
    ctx.fillStyle = idx === 0 ? '#FFFFFF' : '#A3A3A3';
    ctx.font =
      idx === 0
        ? '700 17px Inter, system-ui, sans-serif'
        : '500 14px Inter, system-ui, sans-serif';
    ctx.fillText(line, width / 2, footerStartY + idx * 26);
  });

  ctx.fillStyle = '#737373';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillText(
    'DIGITALLY VERIFIED OFFICIAL RECEIPT • R3 FITNESS STUDIO',
    width / 2,
    cardY + cardH - 26
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          try {
            const dataUrl = canvas.toDataURL('image/png');
            const byteStr = atob(dataUrl.split(',')[1]);
            const arr = new Uint8Array(byteStr.length);
            for (let i = 0; i < byteStr.length; i += 1) {
              arr[i] = byteStr.charCodeAt(i);
            }
            resolve(new Blob([arr], { type: 'image/png' }));
          } catch (err) {
            reject(err);
          }
        }
      },
      'image/png',
      1.0
    );
  });
}

/**
 * Generates a high-resolution (2x pixelRatio) PNG Blob targeting the live
 * receipt card DOM element via html-to-image, with an automatic crisp HTML5 Canvas fallback
 * so generation never fails or clips UI across any browser.
 */
export async function generateReceiptPngBlob(
  receipt: PaymentReceipt,
  cardElement?: HTMLElement | null
): Promise<Blob> {
  if (cardElement) {
    try {
      const domBlob = await toBlob(cardElement, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#0B0B0D',
      });
      if (domBlob && domBlob.size > 0) {
        return domBlob;
      }
    } catch {
      try {
        const domBlobNoFonts = await toBlob(cardElement, {
          pixelRatio: 2,
          cacheBust: true,
          backgroundColor: '#0B0B0D',
          skipFonts: true,
        });
        if (domBlobNoFonts && domBlobNoFonts.size > 0) {
          return domBlobNoFonts;
        }
      } catch (fallbackErr) {
        console.warn('html-to-image fallback to HTML5 Canvas renderer:', fallbackErr);
      }
    }
  }

  return renderReceiptCanvasBlob(receipt);
}

/**
 * Triggers a browser file download from a PNG Blob.
 */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1500);
}

/**
 * Generates and downloads the branded Official Payment Receipt as a crisp PNG image.
 */
export async function downloadReceiptAsPng(
  receipt: PaymentReceipt,
  cardElement?: HTMLElement | null
): Promise<void> {
  const blob = await generateReceiptPngBlob(receipt, cardElement);
  triggerBlobDownload(blob, getReceiptFileName(receipt.receiptNo));
}

/**
 * Writes a PNG Blob directly to the desktop system clipboard for instant Ctrl+V pasting.
 */
export async function copyPngBlobToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }

  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob }),
    ]);
    return true;
  } catch (err) {
    console.warn('Clipboard image write blocked or unsupported:', err);
    return false;
  }
}

/**
 * Detects whether the current mobile/PWA client supports Web Share API with PNG files.
 */
export function canShareReceiptFile(file: File): boolean {
  if (typeof navigator === 'undefined') return false;
  if (!isMobileDevice()) return false;
  if (
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function'
  ) {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/**
 * Opens the system email composer pre-addressed with the Official Payment Receipt subject
 * so staff can attach the downloaded PNG receipt directly without plain-text clutter.
 */
export function openReceiptEmailForAttachment(receipt: PaymentReceipt): void {
  if (typeof window === 'undefined') return;
  const recipient = (receipt.email || '').trim();
  const subject = encodeURIComponent(
    `Official Payment Receipt (${receipt.receiptNo}) - R3 Fitness Studio`
  );
  const mailtoUrl = `mailto:${recipient}?subject=${subject}`;

  try {
    const link = document.createElement('a');
    link.href = mailtoUrl;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      try {
        if (link.parentNode) {
          link.parentNode.removeChild(link);
        }
      } catch {
        // ignore
      }
    }, 200);
  } catch {
    window.location.href = mailtoUrl;
  }
}

// ============================================================
// EmailJS 1-Click Automatic Receipt Dispatch
// ============================================================

export const DEFAULT_EMAILJS_SERVICE_ID = 'service_xsafsaf';
export const DEFAULT_EMAILJS_TEMPLATE_ID = 'template_mffkxl6';
export const DEFAULT_EMAILJS_PUBLIC_KEY = 'lJ-xBR5sPrxX_q3y6';

function getEmailJsConfig() {
  const serviceId = (
    import.meta.env.VITE_EMAILJS_SERVICE_ID || DEFAULT_EMAILJS_SERVICE_ID
  ).trim();
  const templateId = (
    import.meta.env.VITE_EMAILJS_TEMPLATE_ID || DEFAULT_EMAILJS_TEMPLATE_ID
  ).trim();
  const publicKey = (
    import.meta.env.VITE_EMAILJS_PUBLIC_KEY || DEFAULT_EMAILJS_PUBLIC_KEY
  ).trim();

  const isPlaceholder = (val: string) =>
    !val ||
    val.startsWith('YOUR_') ||
    val === 'your_service_id' ||
    val === 'your_template_id' ||
    val === 'your_public_key';

  return {
    serviceId,
    templateId,
    publicKey,
    configured:
      !isPlaceholder(serviceId) &&
      !isPlaceholder(templateId) &&
      !isPlaceholder(publicKey),
  };
}

export function isEmailJsConfigured(): boolean {
  return getEmailJsConfig().configured;
}

/**
 * Ensures a JPEG data URL stays cleanly under EmailJS's 50 KB total variable limit.
 */
async function compressDataUrlUnderLimit(
  dataUrl: string,
  maxChars = 44000
): Promise<string> {
  if (dataUrl.length <= maxChars) return dataUrl;

  const img = await loadImage(dataUrl);
  if (!img) return dataUrl;

  const attempts: Array<{ scale: number; quality: number }> = [
    { scale: 0.85, quality: 0.72 },
    { scale: 0.72, quality: 0.65 },
    { scale: 0.6, quality: 0.58 },
    { scale: 0.5, quality: 0.5 },
  ];

  let latest = dataUrl;
  for (const { scale, quality } of attempts) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(240, Math.round(img.width * scale));
    canvas.height = Math.max(320, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    ctx.fillStyle = '#0D0D0D';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    latest = canvas.toDataURL('image/jpeg', quality);
    if (latest.length <= maxChars) {
      return latest;
    }
  }

  return latest;
}

/**
 * Captures the right-hand branded receipt card as a lightweight compressed JPEG
 * data URL (quality: 0.82, pixelRatio: 1.5) sized safely under EmailJS's 50 KB limit.
 */
export async function generateReceiptJpegDataUrl(
  receipt: PaymentReceipt,
  cardElement?: HTMLElement | null
): Promise<string> {
  let rawDataUrl: string | null = null;

  if (cardElement) {
    try {
      rawDataUrl = await toJpeg(cardElement, {
        quality: 0.82,
        pixelRatio: 1.5,
        cacheBust: true,
        backgroundColor: '#0D0D0D',
      });
    } catch {
      try {
        rawDataUrl = await toJpeg(cardElement, {
          quality: 0.82,
          pixelRatio: 1.5,
          cacheBust: true,
          backgroundColor: '#0D0D0D',
          skipFonts: true,
        });
      } catch (err) {
        console.warn('toJpeg fallback to HTML5 Canvas renderer:', err);
      }
    }
  }

  if (!rawDataUrl) {
    const pngBlob = await renderReceiptCanvasBlob(receipt);
    rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to encode canvas receipt'));
      reader.readAsDataURL(pngBlob);
    });
  }

  return compressDataUrlUnderLimit(rawDataUrl, 44000);
}

export interface EmailJsDispatchResult {
  ok: boolean;
  unconfigured?: boolean;
  storageError?: boolean;
  error?: string;
  publicUrl?: string;
}

/**
 * Sends the branded Official Payment Receipt directly to the client's email inbox
 * via EmailJS with the crisp PNG receipt card uploaded to Supabase Storage as `receipt_image_url`.
 */
export async function sendReceiptViaEmailJs(
  receipt: PaymentReceipt,
  cardElement?: HTMLElement | null
): Promise<EmailJsDispatchResult> {
  const { serviceId, templateId, publicKey, configured } = getEmailJsConfig();
  if (!configured) {
    return {
      ok: false,
      unconfigured: true,
      error:
        'EmailJS keys are not configured in .env yet (VITE_EMAILJS_SERVICE_ID / TEMPLATE_ID / PUBLIC_KEY).',
    };
  }

  const r = normalizeReceipt(receipt);
  const recipientEmail = (r.email || '').trim();
  if (!recipientEmail) {
    return {
      ok: false,
      error: "Please enter the client's email address first.",
    };
  }

  // 1. Render receipt card to high-res PNG Blob (pixelRatio: 2, backgroundColor: '#0B0B0D')
  let pngBlob: Blob;
  try {
    pngBlob = await generateReceiptPngBlob(r, cardElement);
  } catch (renderErr) {
    const errText =
      renderErr instanceof Error ? renderErr.message : 'Receipt PNG rendering failed';
    return {
      ok: false,
      error: `Could not render receipt PNG: ${errText}`,
    };
  }

  // 2. Upload PNG Blob to Supabase Storage ('receipts' bucket)
  const uploadRes = await uploadReceiptPngToStorage(r.receiptNo, pngBlob);
  if (!uploadRes.ok || !uploadRes.publicUrl) {
    return {
      ok: false,
      storageError: true,
      error: uploadRes.error || 'Failed to upload receipt PNG to Supabase Storage',
    };
  }

  const publicUrl = uploadRes.publicUrl;

  // 3. Send exact receipt image via EmailJS template
  try {
    await emailjs.send(
      serviceId,
      templateId,
      {
        to_email: recipientEmail,
        client_name: r.memberName,
        receipt_no: r.receiptNo,
        receipt_date: r.receiptDateTime,
        plan_name: r.planName,
        validity_period: r.validityText,
        payment_method: r.paymentMethod,
        total_paid: String(r.amount),
        custom_notes: r.notes.trim() || DEFAULT_RECEIPT_FOOTER,
        receipt_image_url: publicUrl,
        receipt_image: publicUrl, // backward compatibility
      },
      publicKey
    );

    return { ok: true, publicUrl };
  } catch (err) {
    const errText =
      typeof err === 'object' && err !== null && 'text' in err
        ? String((err as { text?: unknown }).text || 'EmailJS send failed')
        : err instanceof Error
        ? err.message
        : 'EmailJS delivery failed';
    return { ok: false, error: errText, publicUrl };
  }
}
