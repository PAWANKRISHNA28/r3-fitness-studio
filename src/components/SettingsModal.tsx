import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageSquareShare,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Wallet,
  X,
} from 'lucide-react';
import { WhatsAppDispatchMode } from '../types/gym';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  adminPin: string;
  onSaveAdminPin: (newPin: string) => void;
  upiId: string;
  onSaveUpiId: (newUpi: string) => void;
  onLockApp: () => void;
  dispatchMode?: WhatsAppDispatchMode;
  onToggleDispatchMode?: (mode: WhatsAppDispatchMode) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  adminPin,
  onSaveAdminPin,
  upiId,
  onSaveUpiId,
  onLockApp,
  dispatchMode = 'desktop',
  onToggleDispatchMode,
}) => {
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [showPins, setShowPins] = useState(false);

  const [upiInput, setUpiInput] = useState(upiId);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);
  const [upiSuccess, setUpiSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const isDefaultPin = adminPin === '202600';

  const handleUpdatePin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinSuccess(null);

    // Filter only digits
    const cleanedCurrent = currentPinInput.replace(/\D/g, '');
    const cleanedNew = newPinInput.replace(/\D/g, '');
    const cleanedConfirm = confirmPinInput.replace(/\D/g, '');

    if (cleanedCurrent !== adminPin) {
      setPinError('Current PIN is incorrect. Try again.');
      return;
    }

    if (cleanedNew.length !== 6) {
      setPinError('New PIN must be exactly 6 numeric digits.');
      return;
    }

    if (cleanedNew !== cleanedConfirm) {
      setPinError('New PIN and confirmation PIN do not match.');
      return;
    }

    onSaveAdminPin(cleanedNew);
    setPinSuccess('6-digit Admin PIN updated & synced to Excel successfully!');
    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
  };

  const handleSaveUpi = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveUpiId(upiInput.trim());
    setUpiSuccess('Gym UPI ID saved & synced to Excel!');
    setTimeout(() => setUpiSuccess(null), 3000);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="relative z-10 w-[95vw] sm:max-w-xl my-auto max-h-[88dvh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0D0D0D]/95 p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#6D001A] bg-[#6D001A]/35 text-[#FF99AC]">
              <Sliders className="h-5 w-5" />
            </span>
            <div>
              <h3
                id="settings-modal-title"
                className="font-display text-base font-bold text-white"
              >
                Settings &amp; Security
              </h3>
              <p className="text-xs text-[#A3A3A3]">
                Manage 6-digit staff/owner PIN &amp; studio payment details
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-[#A3A3A3] transition-colors hover:bg-[#141414] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {/* Section 1: Change 6-Digit Admin PIN */}
          <div className="rounded-xl border border-white/10 bg-[#141414]/70 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-[#FF99AC]" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Change 6-Digit Staff / Owner PIN
                </h4>
              </div>
              <span
                className={`font-mono-tabular rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isDefaultPin
                    ? 'border border-[#6D001A] bg-[#6D001A]/40 text-[#FF99AC]'
                    : 'border border-emerald-500/30 bg-emerald-950/30 text-emerald-300'
                }`}
              >
                {isDefaultPin ? 'Default PIN: 202600' : 'Custom 6-Digit PIN'}
              </span>
            </div>

            <p className="mt-2.5 text-xs text-[#A3A3A3] leading-relaxed">
              The 6-digit PIN protects access to member contact details, membership renewals, and financial logs.
            </p>

            {pinError && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#8A0021] bg-[#6D001A]/35 px-3.5 py-2 text-xs font-medium text-[#FF99AC]">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}

            {pinSuccess && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{pinSuccess}</span>
              </div>
            )}

            <form onSubmit={handleUpdatePin} className="mt-4 space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="current-pin"
                    className="text-[11px] font-semibold text-[#A3A3A3] uppercase tracking-wider"
                  >
                    Current 6-Digit PIN
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPins(!showPins)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#A3A3A3] hover:text-white"
                  >
                    {showPins ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    <span>{showPins ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
                <input
                  id="current-pin"
                  type={showPins ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter current 6-digit PIN (default: 202600)"
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="new-pin"
                    className="mb-1.5 block text-[11px] font-semibold text-[#A3A3A3] uppercase tracking-wider"
                  >
                    New 6-Digit PIN
                  </label>
                  <input
                    id="new-pin"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 582910"
                    className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-pin"
                    className="mb-1.5 block text-[11px] font-semibold text-[#A3A3A3] uppercase tracking-wider"
                  >
                    Confirm New PIN
                  </label>
                  <input
                    id="confirm-pin"
                    type={showPins ? 'text' : 'password'}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={confirmPinInput}
                    onChange={(e) => setConfirmPinInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="Re-enter 6 digits"
                    className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={newPinInput.length !== 6 || confirmPinInput.length !== 6}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#8A0021] bg-[#6D001A] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(109,0,26,0.45)] transition-all hover:bg-[#8A0021] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <KeyRound className="h-4 w-4" />
                <span>Save 6-Digit PIN &amp; Sync to Excel</span>
              </button>
            </form>
          </div>

          {/* Section 2: Studio UPI Payment ID */}
          <div className="rounded-xl border border-white/10 bg-[#141414]/70 p-4 sm:p-5">
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <Wallet className="h-4 w-4 text-[#FF99AC]" />
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Studio UPI Payment ID
              </h4>
            </div>

            <p className="mt-2.5 text-xs text-[#A3A3A3] leading-relaxed">
              Auto-injected into the {'{upi}'} token for all WhatsApp renewal reminders, expiring notices, and receipts.
            </p>

            {upiSuccess && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-2 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{upiSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSaveUpi} className="mt-4 flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                placeholder="e.g. r3fitness@upi or 9820012345@paytm"
                className="font-mono-tabular flex-1 rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-sm text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
              />
              <button
                type="submit"
                className="min-h-[44px] sm:min-h-0 flex items-center justify-center rounded-xl border border-white/20 bg-white px-5 py-2.5 text-xs font-bold text-black transition-all hover:bg-[#E5E5E5]"
              >
                Save UPI
              </button>
            </form>
          </div>

          {/* Section 3: WhatsApp Launcher Mode */}
          <div className="rounded-xl border border-white/10 bg-[#141414]/70 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <MessageSquareShare className="h-4 w-4 text-[#FF99AC]" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  WhatsApp Launcher
                </h4>
              </div>
              <span className="font-mono-tabular rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[10px] text-[#A3A3A3]">
                {dispatchMode === 'desktop' || dispatchMode === 'app'
                  ? 'WhatsApp Desktop App (0 Tabs)'
                  : 'Web WhatsApp (Single Window)'}
              </span>
            </div>

            <p className="mt-2.5 text-xs text-[#A3A3A3] leading-relaxed">
              Choose how member reminders, birthday/festival wishes, and payment receipts launch on this PC:
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option 1: WhatsApp Desktop App (Recommended, Zero Tabs) */}
              <button
                type="button"
                onClick={() => onToggleDispatchMode?.('desktop')}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all ${
                  dispatchMode === 'desktop' || dispatchMode === 'app'
                    ? 'border-[#8A0021] bg-[#6D001A]/35 shadow-[0_0_16px_rgba(109,0,26,0.35)]'
                    : 'border-[#262626] bg-[#000000] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-xs font-bold text-white">WhatsApp Desktop App</span>
                  <span className="font-mono text-[9px] text-[#FF99AC] rounded-md border border-[#8A0021] bg-[#6D001A]/40 px-1.5 py-0.5 font-bold">
                    whatsapp:// · Recommended
                  </span>
                </div>
                <p className="text-[11px] text-[#A3A3A3]">
                  Requires WhatsApp installed from Microsoft Store. Hands every member's chat directly to the desktop app with 0 browser tabs.
                </p>
              </button>

              {/* Option 2: Web WhatsApp (Single Window) */}
              <button
                type="button"
                onClick={() => onToggleDispatchMode?.('web_popup')}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-all ${
                  dispatchMode === 'web_popup' || dispatchMode === 'web'
                    ? 'border-[#8A0021] bg-[#6D001A]/35 shadow-[0_0_16px_rgba(109,0,26,0.35)]'
                    : 'border-[#262626] bg-[#000000] hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-xs font-bold text-white">Web WhatsApp</span>
                  <span className="rounded-md border border-[#25D366]/40 bg-[#25D366]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#25D366]">
                    Single Window
                  </span>
                </div>
                <p className="text-[11px] text-[#A3A3A3]">
                  Reuses 1 single browser window (1100×800) for all members without spawning multiple tabs.
                </p>
              </button>
            </div>
          </div>

          {/* Section 4: Lock Screen Action */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#000000] p-4">
            <div>
              <h4 className="text-xs font-bold text-white">Lock Screen Now</h4>
              <p className="text-[11px] text-[#A3A3A3]">
                Immediately lock the dashboard when stepping away from the front desk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onLockApp();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#8A0021] bg-[#6D001A]/40 px-4 py-2 text-xs font-semibold text-[#FF99AC] transition-all hover:bg-[#6D001A] hover:text-white"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Lock Now</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-0 flex items-center justify-center rounded-xl bg-white px-5 py-2 text-xs font-bold text-black transition-colors hover:bg-[#E5E5E5]"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
