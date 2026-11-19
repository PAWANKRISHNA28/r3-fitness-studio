import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Delete,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { LuxuryAnimatedBackground } from './LuxuryAnimatedBackground';

interface LockScreenProps {
  activePin: string;
  onUnlock: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  activePin,
  onUnlock,
}) => {
  const [pin, setPin] = useState<string>('');
  const [isShaking, setIsShaking] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  const isDefaultPin = activePin === '202600';

  const verifyPin = (candidatePin: string) => {
    if (candidatePin === activePin) {
      setIsSuccess(true);
      setErrorMessage(null);
      setTimeout(() => {
        onUnlock();
      }, 250);
    } else {
      setIsShaking(true);
      setErrorMessage('Incorrect 6-digit PIN. Try again.');
      setTimeout(() => {
        setPin('');
        setIsShaking(false);
      }, 450);
    }
  };

  const handleDigit = (digit: string) => {
    if (pin.length >= 6 || isSuccess) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    setErrorMessage(null);

    if (nextPin.length === 6) {
      verifyPin(nextPin);
    }
  };

  const handleBackspace = () => {
    if (isSuccess) return;
    setPin((prev) => prev.slice(0, -1));
    setErrorMessage(null);
  };

  const handleClear = () => {
    if (isSuccess) return;
    setPin('');
    setErrorMessage(null);
  };

  // Physical keyboard listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
        handleClear();
      } else if (e.key === 'Enter') {
        if (pin.length === 6) {
          verifyPin(pin);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin, activePin, isSuccess]);

  const KEYPAD_NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center p-4 bg-[#000000] text-white select-none overflow-y-auto">
      <LuxuryAnimatedBackground />

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center my-auto px-4 py-6 rounded-3xl border border-white/10 bg-[#0D0D0D]/90 shadow-[0_24px_80px_rgba(0,0,0,0.95)] backdrop-blur-2xl">
        {/* Brand Icon / Logo */}
        <div className="flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center overflow-hidden rounded-3xl border border-[#8A0021] bg-[#000000] p-1.5 shadow-[0_0_36px_rgba(109,0,26,0.65)]">
          <img
            src="/r3-logo.png"
            alt="R3 Fitness Studio"
            className="h-full w-full object-contain filter drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]"
          />
        </div>

        {/* Title */}
        <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-4">
          R3 FITNESS STUDIO
        </h1>

        <div className="flex items-center gap-1.5 mt-1">
          <span className="font-mono-tabular rounded-full border border-[#6D001A] bg-[#6D001A]/35 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#FF99AC] uppercase">
            Staff &amp; Owner Security Lock
          </span>
        </div>

        <p className="mt-2 text-xs text-[#A3A3A3]">
          Enter your 6-digit authorization PIN to unlock dashboard
        </p>

        {/* 6-Digit Masked Indicator Dots */}
        <div
          aria-label={`${pin.length} of 6 digits entered`}
          className={`flex items-center justify-center gap-3.5 sm:gap-4 my-5 ${
            isShaking ? 'animate-shake' : ''
          }`}
        >
          {[0, 1, 2, 3, 4, 5].map((index) => {
            const isFilled = pin.length > index;
            return (
              <div
                key={index}
                className={`h-4 w-4 sm:h-4.5 sm:w-4.5 rounded-full border transition-all duration-200 ${
                  isSuccess
                    ? 'border-emerald-400 bg-emerald-500 shadow-[0_0_16px_#34d399] scale-110'
                    : isFilled
                    ? 'border-[#FF99AC] bg-[#6D001A] shadow-[0_0_14px_rgba(255,153,172,0.9)] scale-110'
                    : 'border-[#333333] bg-[#141414]'
                }`}
              />
            );
          })}
        </div>

        {/* Error or Default PIN Notification */}
        <div className="min-h-[28px] mb-3 flex items-center justify-center">
          {errorMessage ? (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FF99AC] animate-shake">
              <AlertCircle className="h-4 w-4 text-[#FF99AC]" />
              <span>{errorMessage}</span>
            </div>
          ) : isSuccess ? (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              <span>PIN Verified &middot; Unlocking...</span>
            </div>
          ) : isDefaultPin ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#6D001A]/60 bg-[#6D001A]/20 px-3 py-1 text-[11px] font-medium text-[#FF99AC]">
              <KeyRound className="h-3 w-3" />
              <span>
                Default PIN: <strong className="font-mono-tabular font-bold text-white">202600</strong> &mdash; Change in Settings
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-[#737373]">
              Protected with 6-digit encryption
            </span>
          )}
        </div>

        {/* Interactive Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full max-w-[280px]">
          {KEYPAD_NUMBERS.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => handleDigit(num)}
              className="flex h-13 sm:h-14 items-center justify-center rounded-2xl border border-white/10 bg-[#141414]/90 text-lg sm:text-xl font-bold font-mono-tabular text-white backdrop-blur-xl transition-all duration-150 active:scale-95 active:bg-[#6D001A] active:border-[#8A0021] hover:border-white/25 hover:bg-[#1C1C1C]"
            >
              {num}
            </button>
          ))}

          {/* Bottom Row: Clear, 0, Backspace */}
          <button
            type="button"
            onClick={handleClear}
            title="Clear entered digits"
            className="flex h-13 sm:h-14 items-center justify-center rounded-2xl border border-white/10 bg-[#141414]/60 text-xs font-bold text-[#A3A3A3] transition-all duration-150 active:scale-95 hover:border-white/25 hover:bg-[#1C1C1C] hover:text-white"
          >
            <RotateCcw className="h-4 w-4 mr-1 opacity-70" />
            <span>Clear</span>
          </button>

          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="flex h-13 sm:h-14 items-center justify-center rounded-2xl border border-white/10 bg-[#141414]/90 text-lg sm:text-xl font-bold font-mono-tabular text-white backdrop-blur-xl transition-all duration-150 active:scale-95 active:bg-[#6D001A] active:border-[#8A0021] hover:border-white/25 hover:bg-[#1C1C1C]"
          >
            0
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            title="Backspace"
            aria-label="Delete last digit"
            className="flex h-13 sm:h-14 items-center justify-center rounded-2xl border border-white/10 bg-[#141414]/60 text-white transition-all duration-150 active:scale-95 hover:border-white/25 hover:bg-[#1C1C1C]"
          >
            <Delete className="h-5 w-5 text-[#A3A3A3]" />
          </button>
        </div>

        {/* Manual Unlock Button (Active when 6 digits entered) */}
        <button
          type="button"
          onClick={() => {
            if (pin.length === 6) verifyPin(pin);
          }}
          disabled={pin.length < 6 || isSuccess}
          className={`mt-4 w-full max-w-[280px] flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-xs font-bold transition-all ${
            pin.length === 6 && !isSuccess
              ? 'border border-[#8A0021] bg-[#6D001A] text-white shadow-[0_0_20px_rgba(109,0,26,0.6)] hover:bg-[#8A0021]'
              : 'border border-white/5 bg-[#141414] text-[#525252] cursor-not-allowed'
          }`}
        >
          {isSuccess ? (
            <Unlock className="h-4 w-4 text-emerald-400" />
          ) : (
            <Lock className="h-4 w-4" />
          )}
          <span>{isSuccess ? 'Unlocking...' : 'Unlock Dashboard'}</span>
        </button>
      </div>
    </div>
  );
};
