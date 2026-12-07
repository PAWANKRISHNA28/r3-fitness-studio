import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Loader2,
  Mail,
  MessageSquareShare,
  Receipt,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  EnrichedMember,
  PaymentReceipt,
  ReceiptPaymentStatus,
} from '../types/gym';
import { formatDisplayDate, formatINR, toLocalIsoDate } from '../utils/dateAndStatus';
import {
  DEFAULT_RECEIPT_FOOTER,
  downloadReceiptAsPng,
  generateBillNo,
} from '../utils/receipt';

const SERVICE_ITEM_PRESETS = [
  '1 Month Gym Membership',
  '3 Months Package',
  'Personal Training',
  'Admission Fee',
  'Supplements',
] as const;

const QUICK_BILL_PAYMENT_MODES = ['UPI', 'Cash', 'Card'] as const;

interface QuickBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: EnrichedMember[];
  existingReceipts: PaymentReceipt[];
  onSaveBill: (bill: PaymentReceipt, previousReceiptNo?: string) => void;
  onSendWhatsApp: (
    bill: PaymentReceipt,
    previousReceiptNo?: string
  ) => Promise<void> | void;
  onSendEmail: (
    bill: PaymentReceipt,
    cardElement: HTMLElement | null,
    previousReceiptNo?: string
  ) => Promise<void> | void;
  onToast?: (msg: string, kind?: 'info' | 'error' | 'success') => void;
}

export const QuickBillModal: React.FC<QuickBillModalProps> = ({
  isOpen,
  onClose,
  members,
  existingReceipts,
  onSaveBill,
  onSendWhatsApp,
  onSendEmail,
  onToast,
}) => {
  const billCardRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [customerMode, setCustomerMode] = useState<'member' | 'walkin'>('member');
  const [memberSearch, setMemberSearch] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');

  const [billNo, setBillNo] = useState('');
  const [savedBillNo, setSavedBillNo] = useState<string | undefined>(undefined);
  const [billDate, setBillDate] = useState<string>(toLocalIsoDate());
  const [createdAtIso, setCreatedAtIso] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [serviceDescription, setServiceDescription] = useState(
    '1 Month Gym Membership'
  );
  const [validityText, setValidityText] = useState('');
  const [startDate, setStartDate] = useState<string>(toLocalIsoDate());
  const [endDate, setEndDate] = useState<string>(toLocalIsoDate());

  const [amountPaidInput, setAmountPaidInput] = useState('999');
  const [discountInput, setDiscountInput] = useState('0');
  const [balanceDueInput, setBalanceDueInput] = useState('0');
  const [paymentMode, setPaymentMode] = useState<string>('UPI');
  const [notes, setNotes] = useState(DEFAULT_RECEIPT_FOOTER);

  const [isSaved, setIsSaved] = useState(false);
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // Initialize fresh bill state whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const today = toLocalIsoDate();
    setCustomerMode(members.length > 0 ? 'member' : 'walkin');
    setMemberSearch('');
    setIsDropdownOpen(false);
    setSelectedMemberId('');
    setBillNo(generateBillNo(existingReceipts, today));
    setSavedBillNo(undefined);
    setBillDate(today);
    setCreatedAtIso(new Date().toISOString());
    setCustomerName('');
    setPhone('');
    setEmail('');
    setServiceDescription('1 Month Gym Membership');
    setValidityText('');
    setStartDate(today);
    setEndDate(today);
    setAmountPaidInput('999');
    setDiscountInput('0');
    setBalanceDueInput('0');
    setPaymentMode('UPI');
    setNotes(DEFAULT_RECEIPT_FOOTER);
    setIsSaved(false);
  }, [isOpen]); // intentionally only reset on modal open

  // Escape key closes modal (or dropdown first)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isDropdownOpen) {
          setIsDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isDropdownOpen, onClose]);

  // Close member dropdown when clicking outside
  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isDropdownOpen]);

  const filteredMemberOptions = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const list = [...members].sort((a, b) => a.name.localeCompare(b.name));
    if (!q) return list;
    return list.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q) ||
        m.planName.toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  if (!isOpen) return null;

  const parsedAmountPaid = Math.max(0, Number(amountPaidInput) || 0);
  const parsedDiscount = Math.max(0, Number(discountInput) || 0);
  const parsedBalanceDue = Math.max(0, Number(balanceDueInput) || 0);
  const computedSubTotal = parsedAmountPaid + parsedDiscount + parsedBalanceDue;

  const derivedStatus: ReceiptPaymentStatus =
    parsedBalanceDue > 0
      ? parsedAmountPaid > 0
        ? 'PARTIAL'
        : 'PENDING'
      : parsedAmountPaid > 0
      ? 'PAID'
      : 'PENDING';

  const formattedBillDate = formatDisplayDate(billDate || toLocalIsoDate());

  const handleSelectMember = (member: EnrichedMember) => {
    setSelectedMemberId(member.id);
    setCustomerName(member.name);
    setPhone(member.phone);
    setEmail(member.email || '');
    setServiceDescription(member.planName || '1 Month Gym Membership');
    setAmountPaidInput(String(member.amount || 0));
    setDiscountInput('0');
    setBalanceDueInput('0');
    setStartDate(member.startDate || toLocalIsoDate());
    setEndDate(member.endDate || toLocalIsoDate());
    setValidityText(
      member.startDate && member.endDate
        ? `${formatDisplayDate(member.startDate)} to ${formatDisplayDate(member.endDate)}`
        : ''
    );
    setMemberSearch(member.name);
    setIsDropdownOpen(false);
    setIsSaved(false);
  };

  const handleSwitchMode = (mode: 'member' | 'walkin') => {
    setCustomerMode(mode);
    setIsDropdownOpen(false);
    setIsSaved(false);
    if (mode === 'walkin') {
      setSelectedMemberId('');
      setMemberSearch('');
      setValidityText('');
      const today = billDate || toLocalIsoDate();
      setStartDate(today);
      setEndDate(today);
    }
  };

  const handleBillDateChange = (nextDate: string) => {
    setBillDate(nextDate);
    if (!savedBillNo) {
      setBillNo(generateBillNo(existingReceipts, nextDate));
    }
    if (customerMode === 'walkin') {
      setStartDate(nextDate);
      setEndDate(nextDate);
    }
    setIsSaved(false);
  };

  const handleRegenerateBillNo = () => {
    setBillNo(generateBillNo(existingReceipts, billDate || toLocalIsoDate()));
    setSavedBillNo(undefined);
    setIsSaved(false);
  };

  const buildBillRecord = (): PaymentReceipt => {
    const effectiveDate = billDate || toLocalIsoDate();
    const effectiveBillNo =
      billNo.trim() || generateBillNo(existingReceipts, effectiveDate);
    const effectiveValidity =
      validityText.trim() ||
      (customerMode === 'member' && startDate && endDate && startDate !== endDate
        ? `${formatDisplayDate(startDate)} to ${formatDisplayDate(endDate)}`
        : 'N/A');

    return {
      receiptNo: effectiveBillNo,
      memberId:
        customerMode === 'member' && selectedMemberId
          ? selectedMemberId
          : 'WALK-IN',
      memberName: customerName.trim() || 'Walk-in Customer',
      phone: phone.trim(),
      email: email.trim() || undefined,
      planName: serviceDescription.trim() || 'Gym Service',
      subTotal: computedSubTotal,
      discount: parsedDiscount,
      balanceDue: parsedBalanceDue > 0 ? parsedBalanceDue : undefined,
      amount: parsedAmountPaid,
      startDate: startDate || effectiveDate,
      endDate: endDate || effectiveDate,
      validityText: effectiveValidity,
      paymentDate: effectiveDate,
      receiptDateTime: formatDisplayDate(effectiveDate),
      paymentMethod: paymentMode.trim() || 'UPI',
      paymentStatus: derivedStatus,
      notes,
      kind: 'quick_bill',
      createdAt: createdAtIso || new Date().toISOString(),
    };
  };

  const validateBasicFields = (requirePhone = false): boolean => {
    if (!customerName.trim()) {
      nameInputRef.current?.focus();
      onToast?.('Please enter Customer Name before generating the bill.', 'error');
      return false;
    }
    if (requirePhone && !phone.trim()) {
      phoneInputRef.current?.focus();
      onToast?.('Please enter a valid Phone Number to send via WhatsApp.', 'error');
      return false;
    }
    return true;
  };

  const persistBill = (bill: PaymentReceipt) => {
    onSaveBill(bill, savedBillNo);
    setSavedBillNo(bill.receiptNo);
    setIsSaved(true);
  };

  const handleDownloadPng = async () => {
    if (!validateBasicFields(false)) return;
    try {
      setIsDownloadingPng(true);
      const bill = buildBillRecord();
      persistBill(bill);
      await downloadReceiptAsPng(bill, billCardRef.current);
      onToast?.(`Downloaded ${bill.receiptNo}.png & saved to receipts history`, 'success');
    } catch (err) {
      console.error('Quick Bill PNG error:', err);
      onToast?.('Failed to download bill PNG.', 'error');
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleWhatsApp = async () => {
    if (!validateBasicFields(true)) return;
    try {
      setIsSendingWhatsApp(true);
      const bill = buildBillRecord();
      await onSendWhatsApp(bill, savedBillNo);
      setSavedBillNo(bill.receiptNo);
      setIsSaved(true);
    } finally {
      setIsSendingWhatsApp(false);
    }
  };

  const handleEmail = async () => {
    if (!validateBasicFields(false)) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      emailInputRef.current?.focus();
      onToast?.('Please enter an email address to email the bill.', 'error');
      return;
    }
    try {
      setIsSendingEmail(true);
      const bill = buildBillRecord();
      await onSendEmail(bill, billCardRef.current, savedBillNo);
      setSavedBillNo(bill.receiptNo);
      setIsSaved(true);
    } finally {
      setIsSendingEmail(false);
    }
  };

  const isPaid = derivedStatus === 'PAID';
  const isPartial = derivedStatus === 'PARTIAL';

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-bill-title"
    >
      <div
        className="relative z-10 w-[95vw] max-w-5xl my-auto max-h-[92dvh] overflow-y-auto rounded-2xl border border-white/15 bg-[#0A0A0A]/98 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-[#0D0D0D]/95 px-4 sm:px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#8A0021] bg-[#6D001A]/40 text-[#FF99AC] shadow-[0_0_16px_rgba(109,0,26,0.45)]">
              <Receipt className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="quick-bill-title"
                  className="font-display text-sm sm:text-base font-bold text-white truncate"
                >
                  Quick Bill &amp; Receipt Generator
                </h2>
                {isSaved && (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Saved to History &#10003;
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-[#A3A3A3] truncate">
                Generate instant branded bills for existing members or walk-in customers
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Bill Generator"
            className="rounded-lg border border-white/10 bg-[#141414] p-2 text-[#A3A3A3] transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Split-Screen Content: Left Inputs + Right Live Preview & Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 p-4 sm:p-6">
          {/* LEFT COLUMN — Bill Inputs */}
          <div className="space-y-4">
            {/* Customer Type Segmented Toggle */}
            <div>
              <span className="mb-1.5 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                Bill For
              </span>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#262626] bg-[#141414] p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('member')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-semibold transition-all ${
                    customerMode === 'member'
                      ? 'border border-[#880E27] bg-[#240911] text-white shadow-[0_0_12px_rgba(109,0,26,0.45)]'
                      : 'text-[#A3A3A3] hover:text-white'
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#FF99AC]" />
                  <span>Existing Member</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('walkin')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-semibold transition-all ${
                    customerMode === 'walkin'
                      ? 'border border-[#880E27] bg-[#240911] text-white shadow-[0_0_12px_rgba(109,0,26,0.45)]'
                      : 'text-[#A3A3A3] hover:text-white'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#FF99AC]" />
                  <span>Walk-in / Custom</span>
                </button>
              </div>
            </div>

            {/* Searchable Existing Member Dropdown */}
            {customerMode === 'member' && (
              <div ref={dropdownRef} className="relative">
                <label
                  htmlFor="qb-member-search"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#FF99AC] uppercase"
                >
                  Select Existing Member (Auto-Fills Details)
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A3A3A3]" />
                  <input
                    id="qb-member-search"
                    type="text"
                    value={memberSearch}
                    onFocus={() => setIsDropdownOpen(true)}
                    onChange={(e) => {
                      setMemberSearch(e.target.value);
                      setIsDropdownOpen(true);
                    }}
                    placeholder="Search member by name, phone, or ID..."
                    className="w-full rounded-xl border border-[#8A0021]/60 bg-[#141414] pl-9 pr-9 py-2.5 text-xs sm:text-sm text-white placeholder-[#A3A3A3]/60 focus:border-[#FF99AC] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setIsDropdownOpen((prev) => !prev)}
                    aria-label="Toggle member dropdown"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A3A3A3] hover:text-white"
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${
                        isDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {isDropdownOpen && (
                  <div className="absolute left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-white/15 bg-[#0F0F12] shadow-[0_16px_48px_rgba(0,0,0,0.9)] divide-y divide-white/5">
                    {filteredMemberOptions.length === 0 ? (
                      <div className="px-3.5 py-3 text-xs text-[#A3A3A3]">
                        No matching members found. Switch to Walk-in / Custom to enter manually.
                      </div>
                    ) : (
                      filteredMemberOptions.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSelectMember(m)}
                          className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-[#6D001A]/30 ${
                            selectedMemberId === m.id ? 'bg-[#6D001A]/25' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-xs text-white truncate">
                                {m.name}
                              </span>
                              <span className="font-mono-tabular text-[10px] text-[#A3A3A3]">
                                {m.id}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#A3A3A3] truncate">
                              {m.phone} &middot; {m.planName}
                            </div>
                          </div>
                          <span className="font-mono-tabular shrink-0 text-xs font-bold text-[#FF99AC]">
                            {formatINR(m.amount)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Bill No & Bill Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="qb-bill-no"
                    className="text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                  >
                    Bill / Receipt No.
                  </label>
                  <button
                    type="button"
                    onClick={handleRegenerateBillNo}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#FF99AC] hover:text-white"
                    title="Generate new unique Bill No."
                  >
                    <RefreshCw className="h-2.5 w-2.5" />
                    <span>New</span>
                  </button>
                </div>
                <input
                  id="qb-bill-no"
                  type="text"
                  value={billNo}
                  onChange={(e) => {
                    setBillNo(e.target.value);
                    setIsSaved(false);
                  }}
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="qb-bill-date"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Bill Date
                </label>
                <input
                  id="qb-bill-date"
                  type="date"
                  value={billDate}
                  onChange={(e) => handleBillDateChange(e.target.value)}
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>
            </div>

            {/* Customer Name */}
            <div>
              <label
                htmlFor="qb-customer-name"
                className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Customer Name *
              </label>
              <input
                ref={nameInputRef}
                id="qb-customer-name"
                type="text"
                value={customerName}
                onChange={(e) => {
                  setCustomerName(e.target.value);
                  setIsSaved(false);
                }}
                placeholder="e.g., Arjun Kumar"
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
              />
            </div>

            {/* Phone Number & Email Address (Optional) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="qb-phone"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Phone Number
                </label>
                <input
                  ref={phoneInputRef}
                  id="qb-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setIsSaved(false);
                  }}
                  placeholder="10-digit WhatsApp mobile"
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="qb-email"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
                >
                  Email Address (Optional)
                </label>
                <input
                  ref={emailInputRef}
                  id="qb-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setIsSaved(false);
                  }}
                  placeholder="client@gmail.com"
                  className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                />
              </div>
            </div>

            {/* Service / Item Description */}
            <div>
              <label
                htmlFor="qb-service"
                className="mb-1.5 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Service / Item Description
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {SERVICE_ITEM_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setServiceDescription(preset);
                      setIsSaved(false);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      serviceDescription === preset
                        ? 'border-[#880E27] bg-[#240911] text-white shadow-[0_0_10px_rgba(109,0,26,0.45)]'
                        : 'border-[#242429] bg-[#141417] text-zinc-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="qb-service"
                type="text"
                value={serviceDescription}
                onChange={(e) => {
                  setServiceDescription(e.target.value);
                  setIsSaved(false);
                }}
                placeholder="Enter service, plan, or item description..."
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs sm:text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
              />
            </div>

            {/* Amount Paid, Discount (Optional), Balance Due (Optional) */}
            <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-[#6D001A]/45 bg-[#6D001A]/10 p-3">
              <div>
                <label
                  htmlFor="qb-amount"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.1em] text-[#FF99AC] uppercase truncate"
                >
                  Amount Paid (&#8377;)
                </label>
                <input
                  id="qb-amount"
                  type="number"
                  min="0"
                  step="1"
                  value={amountPaidInput}
                  onChange={(e) => {
                    setAmountPaidInput(e.target.value);
                    setIsSaved(false);
                  }}
                  className="font-mono-tabular w-full rounded-lg border border-[#262626] bg-[#0D0D0D] px-2.5 py-2 text-sm font-bold text-white focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="qb-discount"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.1em] text-emerald-300 uppercase truncate"
                >
                  Discount (&#8377;)
                </label>
                <input
                  id="qb-discount"
                  type="number"
                  min="0"
                  step="1"
                  value={discountInput}
                  onChange={(e) => {
                    setDiscountInput(e.target.value);
                    setIsSaved(false);
                  }}
                  className="font-mono-tabular w-full rounded-lg border border-[#262626] bg-[#0D0D0D] px-2.5 py-2 text-sm font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="qb-balance"
                  className="mb-1 block text-[10px] font-semibold tracking-[0.1em] text-amber-300 uppercase truncate"
                >
                  Balance Due (&#8377;)
                </label>
                <input
                  id="qb-balance"
                  type="number"
                  min="0"
                  step="1"
                  value={balanceDueInput}
                  onChange={(e) => {
                    setBalanceDueInput(e.target.value);
                    setIsSaved(false);
                  }}
                  className="font-mono-tabular w-full rounded-lg border border-[#262626] bg-[#0D0D0D] px-2.5 py-2 text-sm font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="col-span-3 flex items-center justify-between border-t border-white/10 pt-2 text-xs">
                <span className="text-[#A3A3A3]">
                  Gross Bill: <strong className="font-mono-tabular text-white">{formatINR(computedSubTotal)}</strong>
                </span>
                <span className="font-semibold text-white">
                  Total Paid:{' '}
                  <strong className="font-mono-tabular text-sm text-[#FF99AC]">
                    {formatINR(parsedAmountPaid)}
                  </strong>
                </span>
              </div>
            </div>

            {/* Payment Mode: UPI / Cash / Card */}
            <div>
              <span className="mb-1.5 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                Payment Mode
              </span>
              <div className="grid grid-cols-3 gap-2">
                {QUICK_BILL_PAYMENT_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setPaymentMode(mode);
                      setIsSaved(false);
                    }}
                    className={`min-h-[38px] rounded-xl border text-xs font-bold transition-all ${
                      paymentMode === mode
                        ? 'border-[#880E27] bg-[#240911] text-white shadow-[0_0_12px_rgba(109,0,26,0.5)]'
                        : 'border-[#242429] bg-[#141417] text-zinc-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Note */}
            <div>
              <label
                htmlFor="qb-notes"
                className="mb-1 block text-[10px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase"
              >
                Bill Footer Note (Optional)
              </label>
              <input
                id="qb-notes"
                type="text"
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setIsSaved(false);
                }}
                placeholder={DEFAULT_RECEIPT_FOOTER}
                className="w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
              />
            </div>
          </div>

          {/* RIGHT COLUMN — Live Branded Preview + 3 Action Buttons */}
          <div className="flex flex-col lg:sticky lg:top-0 self-start">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-[0.14em] text-[#A3A3A3] uppercase">
                Live Branded Bill Preview
              </h3>
              <span className="font-mono-tabular text-[11px] text-[#FF99AC]">
                Instant Preview
              </span>
            </div>

            {/* Live Branded R3 Fitness Studio Dark & Red Card */}
            <div
              ref={billCardRef}
              className="relative overflow-hidden rounded-2xl border-2 border-[#6D001A] bg-[#0D0D0D] shadow-[0_0_40px_rgba(109,0,26,0.35)]"
            >
              {/* Top Deep Burgundy Accent Gradient Bar */}
              <div className="h-2.5 w-full bg-gradient-to-r from-[#6D001A] via-[#A30027] to-[#6D001A]" />

              {/* Subtle Top Burgundy Radial Glow */}
              <div className="pointer-events-none absolute top-0 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full bg-[#6D001A]/35 blur-3xl" />

              <div className="relative z-10 px-5 pt-6 pb-5 sm:px-6">
                {/* Circular White-Backed R3 Monogram Logo + Studio Header */}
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
                    OFFICIAL BILL / RECEIPT
                  </span>
                </div>

                {/* Bill Number & Date Strip */}
                <div className="mt-5 flex items-center justify-between gap-2 border-y border-white/10 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                      Bill No.
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-xs font-bold text-white truncate">
                      {billNo || '—'}
                    </p>
                  </div>
                  <div className="text-right min-w-0">
                    <p className="text-[9px] font-semibold tracking-[0.12em] text-[#A3A3A3] uppercase">
                      Bill Date
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-xs font-bold text-white truncate">
                      {formattedBillDate}
                    </p>
                  </div>
                </div>

                {/* Customer Details & Item/Plan Description */}
                <div className="mt-4 rounded-xl border border-[#262626] bg-[#141414]/90 divide-y divide-white/5 text-xs">
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Customer Name
                    </span>
                    <span className="font-display font-bold text-white text-right truncate">
                      {customerName.trim() || '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Phone No
                    </span>
                    <span className="font-mono-tabular font-semibold text-white text-right truncate">
                      {phone.trim() || '—'}
                    </span>
                  </div>
                  {email.trim() && (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                        Email ID
                      </span>
                      <span className="font-mono-tabular text-white/90 text-right truncate">
                        {email.trim()}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                      Service / Item
                    </span>
                    <span className="font-semibold text-white text-right">
                      {serviceDescription.trim() || '—'}
                    </span>
                  </div>
                  {validityText.trim() && (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                      <span className="text-[10px] font-bold tracking-[0.1em] text-[#A3A3A3] uppercase shrink-0">
                        Validity
                      </span>
                      <span className="font-mono-tabular font-semibold text-[#FF99AC] text-right">
                        {validityText.trim()}
                      </span>
                    </div>
                  )}
                </div>

                {/* Highlighted Deep Burgundy PAYMENT SUMMARY Box */}
                <div className="mt-4 rounded-xl border border-[#8A0021] bg-gradient-to-br from-[#6D001A]/55 via-[#3B000E]/60 to-[#141414] p-4 shadow-[0_0_24px_rgba(109,0,26,0.35)]">
                  <p className="font-mono-tabular text-[10px] font-bold tracking-[0.14em] text-[#FF99AC] uppercase">
                    Payment Summary
                  </p>

                  {(parsedDiscount > 0 || parsedBalanceDue > 0) && (
                    <div className="mt-2.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-white/75 uppercase tracking-wide text-[11px]">
                          Sub Total
                        </span>
                        <span className="font-mono-tabular font-semibold text-white">
                          {formatINR(computedSubTotal)}
                        </span>
                      </div>

                      {parsedDiscount > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-white/75 uppercase tracking-wide text-[11px]">
                            Discount
                          </span>
                          <span className="font-mono-tabular font-semibold text-emerald-300">
                            - {formatINR(parsedDiscount)}
                          </span>
                        </div>
                      )}

                      {parsedBalanceDue > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-white/75 uppercase tracking-wide text-[11px]">
                            Balance Due
                          </span>
                          <span className="font-mono-tabular font-semibold text-amber-300">
                            {formatINR(parsedBalanceDue)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <div
                    className={`${
                      parsedDiscount > 0 || parsedBalanceDue > 0
                        ? 'mt-3 border-t border-[#FF99AC]/25 pt-3'
                        : 'mt-2'
                    } flex items-center justify-between gap-2`}
                  >
                    <span className="text-xs font-extrabold tracking-wide text-white uppercase">
                      Total Paid
                    </span>
                    <span className="font-mono-tabular text-2xl font-extrabold text-white">
                      {formatINR(parsedAmountPaid)}
                    </span>
                  </div>
                </div>

                {/* Status Badge & Payment Mode Pill */}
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
                    MODE: {(paymentMode || 'UPI').toUpperCase()}
                  </span>
                </div>

                {/* Footer Message (No Website Link) */}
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

            {/* 3 Primary Action Buttons Below Preview */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={isDownloadingPng}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#141414] px-3.5 py-2.5 text-xs font-bold text-white transition-all hover:border-[#8A0021] hover:bg-[#6D001A]/35 disabled:opacity-60"
              >
                {isDownloadingPng ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#FF99AC] shrink-0" />
                ) : (
                  <Download className="h-4 w-4 text-[#FF99AC] shrink-0" />
                )}
                <span>{isDownloadingPng ? 'Saving PNG...' : 'Download Bill PNG'}</span>
              </button>

              <button
                type="button"
                onClick={handleWhatsApp}
                disabled={isSendingWhatsApp}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#6D001A] px-3.5 py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(109,0,26,0.5)] transition-all hover:bg-[#8A0021] disabled:opacity-60"
              >
                {isSendingWhatsApp ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#FF99AC] shrink-0" />
                ) : (
                  <MessageSquareShare className="h-4 w-4 text-[#FF99AC] shrink-0" />
                )}
                <span>Send via WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={handleEmail}
                disabled={isSendingEmail}
                title={
                  email.trim()
                    ? `Send bill to ${email.trim()} via EmailJS`
                    : 'Enter an Email Address first to send via EmailJS'
                }
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-black transition-all hover:bg-[#E5E5E5] disabled:opacity-60"
              >
                {isSendingEmail ? (
                  <Loader2 className="h-4 w-4 animate-spin text-black shrink-0" />
                ) : (
                  <Mail className="h-4 w-4 text-black shrink-0" />
                )}
                <span>{isSendingEmail ? 'Sending...' : 'Email Bill'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
