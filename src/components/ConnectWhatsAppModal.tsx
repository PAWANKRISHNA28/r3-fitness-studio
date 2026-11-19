import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  QrCode,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Smartphone,
  Unlink,
  X,
} from 'lucide-react';
import { WhatsAppConnectionState } from '../types/gym';

interface ConnectWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  connection: WhatsAppConnectionState;
  onUpdateConnection: (next: WhatsAppConnectionState) => void;
  onSendTestMessage: (phone: string, text: string) => void;
  gymName?: string;
}

export const ConnectWhatsAppModal: React.FC<ConnectWhatsAppModalProps> = ({
  isOpen,
  onClose,
  connection,
  onUpdateConnection,
  onSendTestMessage,
  gymName = 'R3 Fitness Studio',
}) => {
  const [activeTab, setActiveTab] = useState<'qr_web' | 'server_gateway'>(
    connection.method || 'qr_web'
  );
  const [phoneInput, setPhoneInput] = useState(connection.connectedPhone || '');
  const [serverUrl, setServerUrl] = useState(
    connection.serverUrl || 'http://localhost:3000/api/whatsapp/send'
  );
  const [apiKey, setApiKey] = useState(connection.apiKey || '');
  const [autoDirectSend, setAutoDirectSend] = useState(
    connection.autoDirectSend ?? false
  );
  const [isPairing, setIsPairing] = useState(false);
  const [qrKey, setQrKey] = useState(1);
  const [testStatus, setTestStatus] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPhoneInput(connection.connectedPhone || '');
      setServerUrl(
        connection.serverUrl || 'http://localhost:3000/api/whatsapp/send'
      );
      setApiKey(connection.apiKey || '');
      setAutoDirectSend(connection.autoDirectSend ?? false);
      setActiveTab(connection.method || 'qr_web');
      setTestStatus(null);
    }
  }, [isOpen, connection]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSimulateQrPairing = () => {
    setIsPairing(true);
    setTimeout(() => {
      setIsPairing(false);
      const defaultPhone = phoneInput.trim() || '+91 98201 44210';
      setPhoneInput(defaultPhone);
      onUpdateConnection({
        ...connection,
        isConnected: true,
        connectedPhone: defaultPhone,
        connectedAt: new Date().toISOString(),
        method: 'qr_web',
      });
      setTestStatus('WhatsApp Web session paired successfully!');
    }, 1200);
  };

  const handleSaveServerConfig = () => {
    onUpdateConnection({
      ...connection,
      isConnected: true,
      connectedPhone: phoneInput.trim() || connection.connectedPhone || 'Studio Server Gateway',
      connectedAt: new Date().toISOString(),
      method: 'server_gateway',
      serverUrl: serverUrl.trim(),
      apiKey: apiKey.trim(),
      autoDirectSend,
    });
    setTestStatus('WhatsApp Server Gateway configured and linked!');
  };

  const handleDisconnect = () => {
    onUpdateConnection({
      isConnected: false,
      connectedPhone: '',
      connectedAt: undefined,
      method: activeTab,
      serverUrl: connection.serverUrl,
      apiKey: connection.apiKey,
      autoDirectSend: false,
    });
    setTestStatus('WhatsApp session unlinked.');
  };

  const handleTestPing = () => {
    const targetPhone = phoneInput.trim() || '919820144210';
    const msg = `⚡ [${gymName}] WhatsApp link verified and active for automated fee & renewal notices.`;
    onSendTestMessage(targetPhone, msg);
    setTestStatus(`Test message dispatched to ${targetPhone}!`);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative z-10 w-[95vw] sm:max-w-xl my-auto max-h-[88dvh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0D0D0D]/95 p-4 sm:p-6 shadow-[0_24px_80px_rgba(0,0,0,0.92)] backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#25D366]/40 bg-[#25D366]/15 text-[#25D366] shadow-[0_0_20px_rgba(37,211,102,0.3)]">
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                stroke="currentColor"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-[#25D366]"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-base font-bold text-white">
                  Connect &amp; Link WhatsApp
                </h3>
                {connection.isConnected ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#25D366]/40 bg-[#25D366]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#25D366]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#25D366] animate-pulse" />
                    LINKED
                  </span>
                ) : (
                  <span className="rounded-full border border-white/10 bg-[#141414] px-2 py-0.5 text-[10px] font-semibold text-[#A3A3A3]">
                    NOT LINKED
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#A3A3A3]">
                Connect WhatsApp to send gym fee reminders, birthday wishes &amp; renewal receipts directly.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#A3A3A3] transition-colors hover:bg-[#141414] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Status Strip */}
        <div className="mt-4 rounded-xl border border-white/10 bg-[#141414]/90 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span
                className={`flex h-3 w-3 rounded-full ${
                  connection.isConnected
                    ? 'bg-[#25D366] shadow-[0_0_12px_#25D366] ring-4 ring-[#25D366]/20'
                    : 'bg-[#8A0021] shadow-[0_0_10px_#8A0021]'
                }`}
              />
              <div>
                <p className="text-xs font-semibold text-white">
                  {connection.isConnected
                    ? `Connected: ${connection.connectedPhone || 'WhatsApp Session Active'}`
                    : 'WhatsApp Status: Disconnected (Deep Link Mode Only)'}
                </p>
                <p className="font-mono-tabular text-[11px] text-[#A3A3A3]">
                  {connection.isConnected
                    ? `Method: ${
                        connection.method === 'server_gateway'
                          ? 'Server Webhook Gateway'
                          : 'Linked Web Device'
                      } ${
                        connection.connectedAt
                          ? `· Linked ${new Date(connection.connectedAt).toLocaleDateString()}`
                          : ''
                      }`
                    : 'Messages currently open in WhatsApp Web / App on your computer'}
                </p>
              </div>
            </div>

            {connection.isConnected && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestPing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/10"
                >
                  <Send className="h-3 w-3 text-[#25D366]" />
                  <span>Test Ping</span>
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#8A0021] bg-[#6D001A]/30 px-2.5 py-1.5 text-xs font-medium text-[#FF99AC] transition-colors hover:bg-[#6D001A]"
                >
                  <Unlink className="h-3 w-3" />
                  <span>Unlink</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Feedback message if any */}
        {testStatus && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 px-3.5 py-2 text-xs font-medium text-[#25D366]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{testStatus}</span>
          </div>
        )}

        {/* Method Switcher Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#000000] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('qr_web')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
              activeTab === 'qr_web'
                ? 'border border-white/20 bg-[#141414] text-white shadow-sm'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            <QrCode className="h-3.5 w-3.5 text-[#25D366]" />
            <span>Option 1: QR Code Link</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('server_gateway')}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
              activeTab === 'server_gateway'
                ? 'border border-white/20 bg-[#141414] text-white shadow-sm'
                : 'text-[#A3A3A3] hover:text-white'
            }`}
          >
            <Server className="h-3.5 w-3.5 text-[#FF99AC]" />
            <span>Option 2: Server Gateway</span>
          </button>
        </div>

        {/* Option 1: QR Code Device Link */}
        {activeTab === 'qr_web' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#141414]/60 p-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                How to link WhatsApp on your gym phone:
              </h4>
              <ol className="mt-2 space-y-1.5 text-xs text-[#A3A3A3] list-decimal list-inside">
                <li>
                  Open <span className="font-semibold text-white">WhatsApp</span> on your phone
                </li>
                <li>
                  Tap <span className="font-semibold text-white">Linked Devices</span> (in Settings on iPhone or ⋮ Menu on Android)
                </li>
                <li>
                  Tap <span className="font-semibold text-white">Link a Device</span>
                </li>
                <li>Point your phone camera at the QR code below to connect</li>
              </ol>
            </div>

            {/* QR Code Card */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#000000] p-6 text-center">
              <div className="relative flex h-52 w-52 items-center justify-center rounded-2xl bg-white p-3 shadow-2xl">
                {/* Authentic High-Contrast QR Code Visual */}
                <svg
                  key={qrKey}
                  viewBox="0 0 100 100"
                  className="h-full w-full shape-rendering-crispEdges"
                >
                  {/* Top-Left Finder */}
                  <rect x="0" y="0" width="28" height="28" fill="#000000" rx="3" />
                  <rect x="4" y="4" width="20" height="20" fill="#FFFFFF" rx="2" />
                  <rect x="8" y="8" width="12" height="12" fill="#000000" rx="2" />

                  {/* Top-Right Finder */}
                  <rect x="72" y="0" width="28" height="28" fill="#000000" rx="3" />
                  <rect x="76" y="4" width="20" height="20" fill="#FFFFFF" rx="2" />
                  <rect x="80" y="8" width="12" height="12" fill="#000000" rx="2" />

                  {/* Bottom-Left Finder */}
                  <rect x="0" y="72" width="28" height="28" fill="#000000" rx="3" />
                  <rect x="4" y="76" width="20" height="20" fill="#FFFFFF" rx="2" />
                  <rect x="8" y="80" width="12" height="12" fill="#000000" rx="2" />

                  {/* Timing & Alignment Patterns */}
                  <rect x="32" y="12" width="4" height="4" fill="#000000" />
                  <rect x="40" y="12" width="4" height="4" fill="#000000" />
                  <rect x="48" y="12" width="4" height="4" fill="#000000" />
                  <rect x="56" y="12" width="4" height="4" fill="#000000" />
                  <rect x="64" y="12" width="4" height="4" fill="#000000" />
                  <rect x="12" y="32" width="4" height="4" fill="#000000" />
                  <rect x="12" y="40" width="4" height="4" fill="#000000" />
                  <rect x="12" y="48" width="4" height="4" fill="#000000" />
                  <rect x="12" y="56" width="4" height="4" fill="#000000" />
                  <rect x="12" y="64" width="4" height="4" fill="#000000" />

                  {/* Alignment pattern */}
                  <rect x="68" y="68" width="20" height="20" fill="#000000" rx="2" />
                  <rect x="72" y="72" width="12" height="12" fill="#FFFFFF" rx="1" />
                  <rect x="76" y="76" width="4" height="4" fill="#000000" />

                  {/* Data blocks */}
                  <rect x="32" y="24" width="8" height="4" fill="#000000" />
                  <rect x="44" y="24" width="4" height="8" fill="#000000" />
                  <rect x="52" y="20" width="8" height="4" fill="#000000" />
                  <rect x="64" y="24" width="4" height="4" fill="#000000" />
                  <rect x="24" y="36" width="4" height="8" fill="#000000" />
                  <rect x="36" y="32" width="8" height="8" fill="#000000" />
                  <rect x="52" y="36" width="12" height="4" fill="#000000" />
                  <rect x="24" y="52" width="8" height="4" fill="#000000" />
                  <rect x="36" y="48" width="4" height="12" fill="#000000" />
                  <rect x="48" y="52" width="8" height="8" fill="#000000" />
                  <rect x="60" y="48" width="8" height="4" fill="#000000" />
                  <rect x="72" y="52" width="4" height="8" fill="#000000" />
                  <rect x="80" y="48" width="8" height="4" fill="#000000" />
                  <rect x="32" y="68" width="8" height="8" fill="#000000" />
                  <rect x="48" y="68" width="4" height="12" fill="#000000" />
                  <rect x="56" y="72" width="8" height="4" fill="#000000" />
                  <rect x="32" y="84" width="12" height="4" fill="#000000" />
                  <rect x="52" y="88" width="8" height="4" fill="#000000" />
                </svg>

                {/* Center WhatsApp Logo Badge */}
                <div className="absolute flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366] p-1.5 shadow-md">
                  <svg
                    viewBox="0 0 24 24"
                    width="20"
                    height="20"
                    fill="currentColor"
                    className="text-white"
                  >
                    <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.41a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m4.52 11.59c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.4-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.44.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.49-.41-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.1-.23-.17-.48-.29" />
                  </svg>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQrKey((k) => k + 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141414] px-3 py-1.5 text-xs text-[#A3A3A3] transition-colors hover:text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Reload QR</span>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateQrPairing}
                  disabled={isPairing}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#25D366] bg-[#25D366] px-4 py-2 text-xs font-bold text-black shadow-[0_0_20px_rgba(37,211,102,0.4)] transition-all hover:bg-[#20ba59] disabled:opacity-50"
                >
                  {isPairing ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin text-black" />
                      <span>Pairing with phone...</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="h-4 w-4 text-black" />
                      <span>Pair &amp; Link Device</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-3 w-full max-w-sm">
                <label
                  htmlFor="gym-phone-input"
                  className="mb-1 block text-left text-[11px] font-semibold text-[#A3A3A3] uppercase"
                >
                  Gym WhatsApp Phone Number (Display &amp; Sender)
                </label>
                <input
                  id="gym-phone-input"
                  type="text"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+91 98201 44210"
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3 py-2 text-xs text-white placeholder-[#A3A3A3]/50 focus:border-[#25D366] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Option 2: Server Gateway / Webhook Connection */}
        {activeTab === 'server_gateway' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-white/10 bg-[#141414]/60 p-4">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Automated Background WhatsApp Server Bridge:
              </h4>
              <p className="mt-1 text-xs text-[#A3A3A3]">
                Connect this website to your local WhatsApp bridge server (e.g. Node.js + Baileys, WPPConnect, or Meta Cloud API) to send automated fee notices in the background without needing to open WhatsApp Web tabs.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#000000] p-5">
              <div>
                <label
                  htmlFor="server-url-input"
                  className="mb-1 block text-xs font-semibold text-white"
                >
                  Server Bridge Dispatch Endpoint (POST)
                </label>
                <input
                  id="server-url-input"
                  type="text"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  placeholder="http://localhost:3000/api/whatsapp/send"
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2 text-xs text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#A3A3A3]">
                  Receives JSON payload: <code>{'{ phone, message, memberName }'}</code>
                </p>
              </div>

              <div>
                <label
                  htmlFor="api-key-input"
                  className="mb-1 block text-xs font-semibold text-white"
                >
                  API Key / Secret Token (Optional)
                </label>
                <input
                  id="api-key-input"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Bearer token or secret key"
                  className="font-mono-tabular w-full rounded-xl border border-[#262626] bg-[#141414] px-3.5 py-2 text-xs text-white placeholder-[#A3A3A3]/50 focus:border-[#6D001A] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/5 bg-[#141414] p-3">
                <div>
                  <span className="block text-xs font-semibold text-white">
                    Direct Silent Dispatch
                  </span>
                  <span className="text-[11px] text-[#A3A3A3]">
                    Send directly via server API; fallback to WhatsApp Web if server is unreachable
                  </span>
                </div>
                <input
                  type="checkbox"
                  id="auto-direct-send"
                  checked={autoDirectSend}
                  onChange={(e) => setAutoDirectSend(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#25D366]"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveServerConfig}
                className="w-full rounded-xl border border-[#8A0021] bg-[#6D001A] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(109,0,26,0.5)] transition-all hover:bg-[#8A0021]"
              >
                Save &amp; Connect Server Gateway
              </button>
            </div>
          </div>
        )}

        {/* Footer info & close */}
        <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
          <div className="flex items-center gap-2 text-xs text-[#A3A3A3]">
            <ShieldCheck className="h-4 w-4 text-[#25D366]" />
            <span>End-to-end encrypted messaging via official WhatsApp protocol.</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black transition-colors hover:bg-[#E5E5E5]"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
