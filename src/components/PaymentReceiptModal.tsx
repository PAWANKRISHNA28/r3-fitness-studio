import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Loader2,
  Mail,
  MessageSquareShare,
  Printer,
  Save,
  X,
} from 'lucide-react';
import { PaymentReceipt, ReceiptPaymentStatus } from '../types/gym';
import { formatINR } from '../utils/dateAndStatus';
import {
  DEFAULT_RECEIPT_FOOTER,
  downloadReceiptAsPng,
  normalizeReceipt,
  openReceiptEmailForAttachment,
  PAYMENT_METHOD_OPTIONS,
} from '../utils/receipt';

interface PaymentReceiptModalProps {
  receipt: PaymentReceipt | null;
  onClose: () => void;
  onSaveReceipt: (updated: PaymentReceipt) => void;
  onSendWhatsApp: (
    updated: PaymentReceipt,
    cardElement: HTMLElement | null
  ) => Promise<void> | void;
  onSendEmail: (
    updated: PaymentReceipt,
    cardElement: HTMLElement | null
  ) => Promise<void> | void;
  onToast?: (msg: string, kind?: 'info' | 'error' | 'success') => void;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  receipt,
  onClose,
  onSaveReceipt,
  onSendWhatsApp,
  onSendEmail,
  onToast,
}) => {
  const receiptCardRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [receiptNo, setReceiptNo] = useState('');
  const [receiptDateTime, setReceiptDateTime] = useState('');
  const [memberName, setMemberName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [planName, setPlanName] = useState('');
  const [validityText, setValidityText] = useState('');
  const [subTotalInput, setSubTotalInput] = useState('0');
  const [discountInput, setDiscountInput] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('UPI / GPay');
  const [paymentStatus, setPaymentStatus] = useState<ReceiptPaymentStatus>('PAID');
  const [notes, setNotes] = useState(DEFAULT_RECEIPT_FOOTER);

  const [isDirty, setIsDirty] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Sync local editor fields whenever a receipt is opened
  useEffect(() => {
    if (!receipt) return;
    const norm = normalizeReceipt(receipt);
    setReceiptNo(norm.receiptNo);
    setReceiptDateTime(norm.receiptDateTime);
    setMemberName(norm.memberName);
    setPhone(norm.phone);
    setEmail(norm.email || '');
    setPlanName(norm.planName);
    setValidityText(norm.validityText);
    setSubTotalInput(String(norm.subTotal));
    setDiscountInput(String(norm.discount));
    setPaymentMethod(norm.paymentMethod);
    setPaymentStatus(norm.paymentStatus);
    setNotes(norm.notes);
    setIsDirty(false);
    setSavedNotice(false);
  }, [receipt]);

  // Escape key closes modal
  useEffect(() => {
    if (!receipt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [receipt, onClose]);

  if (!receipt) return null;

  const parsedSubTotal = Math.max(0, Number(subTotalInput) || 0);
  const parsedDiscount = Math.max(0, Number(discountInput) || 0);
  const computedTotalPaid = Math.max(0, parsedSubTotal - parsedDiscount);

  const buildCurrentReceipt = (): PaymentReceipt => ({
    ...receipt,
    receiptNo: receiptNo.trim() || receipt.receiptNo,
    receiptDateTime: receiptDateTime.trim() || receipt.receiptDateTime,
    memberName: memberName.trim() || receipt.memberName,
    phone: phone.trim() || receipt.phone,
    email: email.trim() || undefined,
    planName: planName.trim() || receipt.planName,
    validityText: validityText.trim() || receipt.validityText,
    subTotal: parsedSubTotal,
    discount: parsedDiscount,
    amount: computedTotalPaid,
    paymentMethod: paymentMethod.trim() || 'UPI / GPay',
    paymentStatus,
    notes,
  });

  const markDirty = () => {
    setIsDirty(true);
    setSavedNotice(false);
  };

  const handleSave = () => {
    const updated = buildCurrentReceipt();
    onSaveReceipt(updated);
    setIsDirty(false);
    setSavedNotice(true);
  };

  const handleWhatsApp = async () => {
    try {
      setIsSendingWhatsApp(true);
      const updated = buildCurrentReceipt();
      await onSendWhatsApp(updated, receiptCardRef.current);
      setIsDirty(false);
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  const handleEmail = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      emailInputRef.current?.focus();
      onToast?.("Please enter the client's email address first.", 'error');
      return;
    }
    try {
      setIsSendingEmail(true);
      const updated = buildCurrentReceipt();
      await onSendEmail(updated, receiptCardRef.current);
      setIsDirty(false);
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleOpenMailApp = () => {
    openReceiptEmailForAttachment(buildCurrentReceipt());
  };

  const handleDownloadPng = async () => {
    try {
      setIsDownloadingPng(true);
      await downloadReceiptAsPng(buildCurrentReceipt(), receiptCardRef.current);
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const isPaid = paymentStatus === 'PAID';
  const isPartial = paymentStatus === 'PARTIAL';

  return createPortal(
    <div
      className="receipt-modal-portal fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-studio-title"
    >
      <div
        className="relative z-10 w-[95vw] max-w-5xl my-auto max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0A0A0A]/98 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Studio Bar (Hidden on Print) */}
        <div className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0D0D0D]/95 px-4 sm:px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8A0021] bg-[#6D001A]/40 text-[#FF99AC] shadow-[0_0_16px_rgba(109,0,26,0.45)]">
              <Edit3 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="receipt-studio-title"
                  className="font-display text-sm sm:text-base font-bold text-white truncate"
                >
                  Edit &amp; Preview Official Payment Receipt
                </h2>
                {savedNotice ? (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Saved &#10003;
                  </span>
                ) : isDirty ? (
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    Unsaved Edits
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] sm:text-xs text-[#A3A3A3] truncate">
                Edit any detail on the left &mdash; the live branded receipt updates instantly on the right
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt studio"
            className="rounded-lg border border-white/10 bg-[#141414] p-2 text-[#A3A3A3] transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Split-Screen Content: Left Editor + Right Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 p-4 sm:p-6">
          {/* LEFT COLUMN — Custom Receipt Editor Form */}
          <div className="no-print space-y-3.5">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-xs font-bold tracking-[0.14em] text-[#FF99AC] uppercase">
                Custom Receipt Editor
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#A3A3A3]">
                Live Sync Active
              </span>
            </div>

            {/* Receipt No & Date/Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rec-no"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Receipt No.
                </label>
                <input
                  id="rec-no"
                  type="text"
                  value={receiptNo}
                  onChange={(e) => {
                    setReceiptNo(e.target.value);
                    markDirty();
                  }}
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rec-datetime"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Receipt Date &amp; Time
                </label>
                <input
                  id="rec-datetime"
                  type="text"
                  value={receiptDateTime}
                  onChange={(e) => {
                    setReceiptDateTime(e.target.value);
                    markDirty();
                  }}
                  placeholder="18 Nov 2026, 10:00 PM"
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>
            </div>

            {/* Client Name */}
            <div>
              <label
                htmlFor="rec-name"
                className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Client Name
              </label>
              <input
                id="rec-name"
                type="text"
                value={memberName}
                onChange={(e) => {
                  setMemberName(e.target.value);
                  markDirty();
                }}
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
              />
            </div>

            {/* Phone & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rec-phone"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Phone Number
                </label>
                <input
                  id="rec-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    markDirty();
                  }}
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rec-email"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Email ID (Optional)
                </label>
                <input
                  ref={emailInputRef}
                  id="rec-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    markDirty();
                  }}
                  placeholder="e.g., member@gmail.com"
                  className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                />
              </div>
            </div>

            {/* Chosen Plan & Validity Period */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="rec-plan"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Chosen Plan
                </label>
                <input
                  id="rec-plan"
                  type="text"
                  value={planName}
                  onChange={(e) => {
                    setPlanName(e.target.value);
                    markDirty();
                  }}
                  className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rec-validity"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Validity Period
                </label>
                <input
                  id="rec-validity"
                  type="text"
                  value={validityText}
                  onChange={(e) => {
                    setValidityText(e.target.value);
                    markDirty();
                  }}
                  placeholder="Start Date to Expiry Date"
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>
            </div>

            {/* Sub Total, Discount & Computed Net Paid */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#6D001A]/45 bg-[#6D001A]/10 p-3">
              <div>
                <label
                  htmlFor="rec-subtotal"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#FF99AC] uppercase"
                >
                  Sub Total (&#8377;)
                </label>
                <input
                  id="rec-subtotal"
                  type="number"
                  min="0"
                  step="1"
                  value={subTotalInput}
                  onChange={(e) => {
                    setSubTotalInput(e.target.value);
                    markDirty();
                  }}
                  className="font-mono-tabular w-full rounded-lg border border-[#262626] bg-[#0D0D0D] px-3 py-2 text-sm font-bold text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rec-discount"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-emerald-300 uppercase"
                >
                  Discount (&#8377;)
                </label>
                <input
                  id="rec-discount"
                  type="number"
                  min="0"
                  step="1"
                  value={discountInput}
                  onChange={(e) => {
                    setDiscountInput(e.target.value);
                    markDirty();
                  }}
                  className="font-mono-tabular w-full rounded-lg border border-[#262626] bg-[#0D0D0D] px-3 py-2 text-sm font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="col-span-2 flex items-center justify-between border-t border-white/10 pt-2 text-xs">
                <span className="font-semibold text-[#A3A3A3]">
                  Auto-Calculated Total Paid:
                </span>
                <span className="font-mono-tabular text-base font-extrabold text-white">
                  {formatINR(computedTotalPaid)}
                </span>
              </div>
            </div>

            {/* Payment Method */}
            <div>
              <label
                htmlFor="rec-method"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Payment Method
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {PAYMENT_METHOD_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(option);
                      markDirty();
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      paymentMethod === option
                        ? 'border-[#8A0021] bg-[#6D001A] text-white shadow-[0_0_12px_rgba(109,0,26,0.5)]'
                        : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <input
                id="rec-method"
                type="text"
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value);
                  markDirty();
                }}
                placeholder="Custom payment method..."
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs text-white focus:border-[#6D001A] focus:outline-none"
              />
            </div>

            {/* Payment Status */}
            <div>
              <span className="mb-1.5 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                Payment Status
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'PAID', label: 'PAID ✓' },
                    { key: 'PARTIAL', label: 'PARTIAL' },
                    { key: 'PENDING', label: 'PENDING' },
                  ] as const
                ).map((st) => {
                  const selected = paymentStatus === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => {
                        setPaymentStatus(st.key);
                        markDirty();
                      }}
                      className={`min-h-[38px] rounded-xl border text-xs font-bold transition-all ${
                        selected
                          ? st.key === 'PAID'
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.3)]'
                            : st.key === 'PARTIAL'
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-[#FF99AC] bg-[#6D001A] text-white'
                          : 'border-[#262626] bg-[#141414] text-[#A3A3A3] hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Additional Notes / Custom Footer Message */}
            <div>
              <label
                htmlFor="rec-notes"
                className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Additional Notes / Custom Footer Message
              </label>
              <textarea
                id="rec-notes"
                rows={2}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  markDirty();
                }}
                placeholder="THANK YOU FOR TRAINING WITH US! 💪 (Add studio address or GST note if needed)"
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
              />
            </div>
          </div>

          {/* RIGHT COLUMN — Live Branded Receipt Card Preview */}
          <div className="flex flex-col lg:sticky lg:top-0 self-start">
            <div className="no-print mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-[0.14em] text-[#A3A3A3] uppercase">
                Live Receipt Preview
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#FF99AC]">
                Ready to Export
              </span>
            </div>

            <div
              ref={receiptCardRef}
              className="receipt-print-area relative overflow-hidden rounded-2xl border-2 border-[#6D001A] bg-[#0D0D0D] shadow-[0_0_40px_rgba(109,0,26,0.35)]"
            >
              {/* Top Deep Burgundy Accent Gradient Bar */}
              <div className="h-2.5 w-full bg-gradient-to-r from-[#6D001A] via-[#A30027] to-[#6D001A]" />

              {/* Subtle Top Burgundy Radial Glow */}
              <div className="pointer-events-none absolute top-0 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-[#6D001A]/35 blur-3xl" />

              <div className="relative z-10 px-5 pt-6 pb-5 sm:px-6">
                {/* Circular White-Backed R3 Monogram Logo + Studio Title */}
                <div className="flex flex-col items-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-white p-2 ring-2 ring-[#8A0021] shadow-[0_0_24px_rgba(109,0,26,0.65)]">
                    <img
                      src="/r3-logo.png"
                      alt="R3 Fitness Studio Monogram"
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <h3 className="font-display mt-3 text-xl font-extrabold tracking-tight text-white">
                    R3 FITNESS STUDIO
                  </h3>

                  <span className="font-mono-tabular mt-1.5 inline-flex items-center rounded-full border border-[#FF99AC]/70 bg-[#6D001A] px-3.5 py-0.5 text-[10px] font-bold tracking-[0.16em] text-white uppercase shadow-[0_0_16px_rgba(109,0,26,0.55)]">
                    OFFICIAL PAYMENT RECEIPT
                  </span>
                </div>

                {/* Receipt No & Date/Time Strip */}
                <div className="mt-5 flex items-center justify-between gap-2 border-y border-white/10 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                      Receipt No.
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-xs font-bold text-white truncate">
                      {receiptNo || '—'}
                    </p>
                  </div>
                  <div className="text-right min-w-0">
                    <p className="text-[9px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                      Date &amp; Time
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-xs font-bold text-white truncate">
                      {receiptDateTime || '—'}
                    </p>
                  </div>
                </div>

                {/* Structured Details Rows */}
                <div className="mt-4 rounded-xl border border-[#262626] bg-[#141414]/90 divide-y divide-white/5 text-xs">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Client Name
                    </span>
                    <span className="font-display font-bold text-white text-right truncate">
                      {memberName || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Phone No
                    </span>
                    <span className="font-mono-tabular font-semibold text-white text-right truncate">
                      {phone || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Email ID
                    </span>
                    <span className="font-mono-tabular text-white/90 text-right truncate">
                      {email.trim() || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Chosen Plan
                    </span>
                    <span className="font-semibold text-white text-right truncate">
                      {planName || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Validity
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#FF99AC] text-right">
                      {validityText || '—'}
                    </span>
                  </div>
                </div>

                {/* Highlighted Deep Burgundy PAYMENT SUMMARY Box */}
                <div className="mt-4 rounded-xl border border-[#8A0021] bg-gradient-to-br from-[#6D001A]/55 via-[#3B000E]/60 to-[#141414] p-4 shadow-[0_0_24px_rgba(109,0,26,0.35)]">
                  <p className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] text-[#FF99AC] uppercase">
                    Payment Summary
                  </p>

                  <div className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-white/75 uppercase tracking-wide text-[11px]">
                        Sub Total
                      </span>
                      <span className="font-mono-tabular font-semibold text-white">
                        {formatINR(parsedSubTotal)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-white/75 uppercase tracking-wide text-[11px]">
                        Discount
                      </span>
                      <span
                        className={`font-mono-tabular font-semibold ${
                          parsedDiscount > 0 ? 'text-emerald-300' : 'text-[#A3A3A3]'
                        }`}
                      >
                        {parsedDiscount > 0
                          ? `- ${formatINR(parsedDiscount)}`
                          : formatINR(0)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#FF99AC]/25 pt-3">
                    <span className="text-xs font-extrabold tracking-wide text-white uppercase">
                      Total Amount Paid
                    </span>
                    <span className="font-mono-tabular text-2xl font-extrabold text-white">
                      {formatINR(computedTotalPaid)}
                    </span>
                  </div>
                </div>

                {/* Status Badge & Payment Method Pill */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-extrabold tracking-wide ${
                      isPaid
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.28)]'
                        : isPartial
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : 'border-[#FF99AC]/60 bg-[#6D001A]/60 text-[#FF99AC]'
                    }`}
                  >
                    {isPaid ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isPaid ? 'PAID ✓' : isPartial ? 'PARTIAL' : 'PENDING'}
                    </span>
                  </span>

                  <span className="font-mono-tabular inline-flex items-center rounded-full border border-white/15 bg-[#141414] px-3 py-1 text-[11px] font-semibold text-white">
                    VIA {(paymentMethod || 'UPI / GPay').toUpperCase()}
                  </span>
                </div>

                {/* Custom Footer Message */}
                <div className="mt-4 border-t border-white/10 pt-3 text-center">
                  <p className="whitespace-pre-line text-xs font-semibold text-white/90">
                    {notes.trim() || DEFAULT_RECEIPT_FOOTER}
                  </p>
                  <p className="font-mono-tabular mt-1.5 text-[9px] tracking-[0.12em] text-[#737373] uppercase">
                    Digitally Verified Official Receipt &bull; R3 Fitness Studio
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Footer (Hidden when Printing) */}
        <div className="no-print sticky bottom-0 z-20 space-y-2.5 border-t border-white/10 bg-[#0D0D0D]/95 p-4 sm:px-6 backdrop-blur-md">
          {/* Primary Image Dispatch Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* 1. Send Receipt Image on WhatsApp */}
            <button
              type="button"
              onClick={handleWhatsApp}
              disabled={isSendingWhatsApp}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#6D001A] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_0_24px_rgba(109,0,26,0.55)] transition-all hover:bg-[#8A0021] disabled:opacity-60"
            >
              <MessageSquareShare className="h-4 w-4 text-[#FF99AC] shrink-0" />
              <span>
                {isSendingWhatsApp
                  ? 'Preparing PNG...'
                  : 'Send Receipt Image on WhatsApp'}
              </span>
            </button>

            {/* 2. Send Receipt via Email (1-Click EmailJS Auto-Dispatch) */}
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={handleEmail}
                disabled={isSendingEmail}
                title={
                  email.trim()
                    ? `Send branded receipt directly to ${email.trim()} via EmailJS`
                    : "Enter client's email address in the editor form first"
                }
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-black transition-all hover:bg-[#E5E5E5] disabled:opacity-60"
              >
                {isSendingEmail ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0 text-black" />
                ) : (
                  <Mail className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {isSendingEmail ? 'Sending Receipt...' : 'Send Receipt via Email'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleOpenMailApp}
                className="text-[11px] font-medium text-[#A3A3A3] underline decoration-white/25 underline-offset-2 transition-colors hover:text-white"
              >
                Open in Mail App (mailto:)
              </button>
            </div>
          </div>

          {/* Secondary Row: Save Receipt, Download PNG, Print / PDF */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 transition-all hover:border-emerald-400 hover:bg-emerald-500/25 hover:text-white"
            >
              <Save className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              <span>{savedNotice ? 'Saved Receipt ✓' : 'Save Receipt'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={isDownloadingPng}
              title="Download crisp high-res PNG receipt image"
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#141414] px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-[#6D001A] hover:bg-[#6D001A]/30 disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5 text-[#FF99AC] shrink-0" />
              <span>{isDownloadingPng ? 'Generating PNG...' : 'Download PNG'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              title="Print receipt or Save as PDF"
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#141414] px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-white/35 hover:bg-white/10"
            >
              <Printer className="h-3.5 w-3.5 text-[#A3A3A3] shrink-0" />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
