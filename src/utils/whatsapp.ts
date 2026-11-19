import { EnrichedMember, WhatsAppDispatchMode } from '../types/gym';
import { formatDisplayDate, formatINR } from './dateAndStatus';

export const WHATSAPP_DISPATCH_MODE_KEY = 'r3_whatsapp_dispatch_mode';

/**
 * Module-level tracked window reference to enforce a single reusable Web WhatsApp tab.
 * When a previous window reference is open, navigation occurs in-place via location.href.
 */
let whatsappWindow: Window | null = null;

export function getWhatsAppWindow(): Window | null {
  return whatsappWindow;
}

export function resetWhatsAppWindow(): void {
  whatsappWindow = null;
}

/**
 * Strips non-numeric characters and normalizes 10-digit Indian numbers with 91 prefix.
 */
export function sanitizePhoneForWhatsApp(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

/**
 * Replaces dynamic template tokens with member & gym billing details.
 */
export function hydrateMessageTemplate(
  template: string,
  member: Pick<EnrichedMember, 'name' | 'planName' | 'amount' | 'endDate'>,
  upiId: string
): string {
  const formattedAmount = formatINR(member.amount);
  const formattedExpiry = formatDisplayDate(member.endDate);

  return template
    .replaceAll('{name}', member.name)
    .replaceAll('{plan}', member.planName)
    .replaceAll('{amount}', formattedAmount)
    .replaceAll('{expiry}', formattedExpiry)
    .replaceAll('{upi}', upiId.trim() || 'your-upi@bank');
}

/**
 * Builds the official WhatsApp Web URL for desktop (single tab target: 'r3_whatsapp_window').
 */
export function buildWhatsAppWebUrl(phone: string, message?: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const encodedText = message ? `&text=${encodeURIComponent(message)}` : '';
  return `https://web.whatsapp.com/send?phone=${cleanPhone}${encodedText}`;
}

/**
 * Builds the native WhatsApp deep link URI scheme for WhatsApp Desktop on PC.
 */
export function buildWhatsAppNativeUrl(phone: string, message?: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const encodedText = message ? `&text=${encodeURIComponent(message)}` : '';
  return `whatsapp://send?phone=${cleanPhone}${encodedText}`;
}

/**
 * Builds the mobile WhatsApp deep link URL for Mobile / PWA devices.
 */
export function buildWhatsAppMobileUrl(phone: string, message?: string): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const encodedText = message ? `&text=${encodeURIComponent(message)}` : '';
  return `https://api.whatsapp.com/send?phone=${cleanPhone}${encodedText}`;
}

/**
 * Reads the saved WhatsApp dispatch mode ('desktop' | 'web_popup') from localStorage, defaulting to 'desktop'.
 */
export function getStoredDispatchMode(): WhatsAppDispatchMode {
  if (typeof window === 'undefined') return 'desktop';
  try {
    const saved = localStorage.getItem(WHATSAPP_DISPATCH_MODE_KEY);
    if (saved === 'desktop' || saved === 'web_popup') {
      return saved;
    }
    // Backward compatibility for legacy mode values
    if (saved === 'web') return 'web_popup';
    if (saved === 'app') return 'desktop';
  } catch {
    // fallback
  }
  return 'desktop';
}

/**
 * Persists the chosen WhatsApp dispatch mode ('desktop' | 'web_popup') to localStorage.
 */
export function setStoredDispatchMode(mode: WhatsAppDispatchMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WHATSAPP_DISPATCH_MODE_KEY, mode);
  } catch {
    // ignore
  }
}

/**
 * Detects if the current client is a mobile device or running in mobile touch / PWA environment.
 */
export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const userAgent = navigator.userAgent || navigator.vendor || '';
  const isMobileUA =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      userAgent
    );
  const isIPadOS =
    /Macintosh/i.test(userAgent) &&
    Boolean(navigator.maxTouchPoints && navigator.maxTouchPoints > 1);
  const isStandalonePWA =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);

  return (
    isMobileUA ||
    isIPadOS ||
    (isStandalonePWA &&
      ('ontouchstart' in window ||
        Boolean(navigator.maxTouchPoints && navigator.maxTouchPoints > 0)))
  );
}

/**
 * Safely launches the native WhatsApp Desktop app via hidden anchor click,
 * eliminating page navigations and preventing duplicate tabs.
 */
function triggerNativeAnchor(nativeUrl: string): void {
  try {
    const link = document.createElement('a');
    link.href = nativeUrl;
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
  } catch (err) {
    console.warn('Anchor dispatch failed, falling back to window.location.href:', err);
    window.location.href = nativeUrl;
  }
}

/**
 * Mode B — 'web_popup' (Single Reusable Web WhatsApp Window):
 * Opens Web WhatsApp in a dedicated popup window (target: 'r3_whatsapp_single_window', width=1100, height=800, left=150, top=80).
 * Passing explicit dimensions causes Chrome/Edge to open and reuse that single popup window
 * for all members (Member 1, Member 2, Member 3) instead of opening multiple browser tabs.
 */
export function openWhatsAppWebSingleWindow(cleanPhone: string, message?: string): void {
  const encodedText = message ? '&text=' + encodeURIComponent(message) : '';
  const url = `https://web.whatsapp.com/send?phone=${cleanPhone}${encodedText}`;

  // Call window.open with fixed window target 'r3_whatsapp_single_window' and popup dimensions
  const popup = window.open(
    url,
    'r3_whatsapp_single_window',
    'width=1100,height=800,left=150,top=80'
  );
  if (popup) {
    whatsappWindow = popup;
    try {
      popup.focus();
    } catch {
      // ignore
    }
  }
}

/**
 * Backward compatibility alias for single tab/window web dispatch.
 */
export const openWhatsAppWebSingleTab = openWhatsAppWebSingleWindow;

/**
 * Dispatches a WhatsApp chat message across all app queues, banners, member rows, and receipts:
 * 1. Mobile / PWA: Uses window.location.href = 'https://api.whatsapp.com/send?phone=' + cleanPhone + encodedText
 *    so it hands off directly to the native Android/iOS WhatsApp app without spawning extra tabs.
 * 2. Desktop PC:
 *    - Mode A — 'desktop' (WhatsApp Desktop App — Recommended, Zero Tabs):
 *      Runs window.location.href = 'whatsapp://send?phone=' + cleanPhone + encodedText;
 *      so Windows hands every member's chat directly to the installed WhatsApp Desktop app without opening any browser tabs.
 *    - Mode B — 'web_popup' (Single Reusable Web WhatsApp Window):
 *      Calls window.open('https://web.whatsapp.com/send?phone=' + cleanPhone + encodedText, 'r3_whatsapp_single_window', 'width=1100,height=800,left=150,top=80');
 *      Because explicit window dimensions (width/height) are passed with a fixed target name ('r3_whatsapp_single_window'),
 *      Chrome/Edge reuses that exact single window for Member 1, Member 2, and Member 3 instead of spawning multiple browser tabs.
 */
export function openWhatsAppChat(
  phoneOrTarget: string,
  message?: string,
  modeOverride?: WhatsAppDispatchMode
): void {
  if (typeof window === 'undefined') return;

  let cleanPhone = '';
  let rawMessage = message || '';

  // Extract phone & message if a full URL or query was provided
  if (phoneOrTarget.includes('?')) {
    try {
      const queryPart = phoneOrTarget.split('?')[1];
      const params = new URLSearchParams(queryPart);
      cleanPhone = sanitizePhoneForWhatsApp(params.get('phone') || '');
      if (!rawMessage && params.has('text')) {
        rawMessage = params.get('text') || '';
      }
    } catch {
      cleanPhone = sanitizePhoneForWhatsApp(phoneOrTarget);
    }
  } else {
    cleanPhone = sanitizePhoneForWhatsApp(phoneOrTarget);
  }

  const encodedText = rawMessage ? '&text=' + encodeURIComponent(rawMessage) : '';

  // Case 1: Mobile / PWA environment — hand off cleanly to native Android/iOS WhatsApp app
  if (isMobileDevice()) {
    const mobileUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}${encodedText}`;
    window.location.href = mobileUrl;
    return;
  }

  // Case 2: Desktop PC
  const effectiveMode = modeOverride || getStoredDispatchMode();

  // Mode A — 'desktop' (WhatsApp Desktop App — Recommended, Zero Tabs):
  if (effectiveMode === 'desktop' || effectiveMode === 'app') {
    const desktopProtocolUrl = `whatsapp://send?phone=${cleanPhone}${encodedText}`;
    try {
      window.location.href = desktopProtocolUrl;
      return;
    } catch (err) {
      console.warn('Direct location.href dispatch failed, trying anchor:', err);
      triggerNativeAnchor(desktopProtocolUrl);
      return;
    }
  }

  // Mode B — 'web_popup' (Single Reusable Web WhatsApp Window):
  openWhatsAppWebSingleWindow(cleanPhone, rawMessage);
}

