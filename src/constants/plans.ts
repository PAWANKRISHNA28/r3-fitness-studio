import {
  MessageTemplates,
  PlanTier,
  PlanTierId,
  WhatsAppConnectionState,
} from '../types/gym';

export const PLAN_TIERS: PlanTier[] = [
  {
    id: 'month_1',
    label: '1 Month (30 Days)',
    shortLabel: '1 Month (30d)',
    durationDays: 30,
    defaultAmount: 999,
    presetAmounts: [999, 1000],
  },
  {
    id: 'month_3',
    label: '3 Months (90 Days)',
    shortLabel: '3 Months (90d)',
    durationDays: 90,
    defaultAmount: 2500,
  },
  {
    id: 'annual_365',
    label: 'Annual Plan (365 Days)',
    shortLabel: 'Annual (365d)',
    durationDays: 365,
    defaultAmount: 8000,
  },
  {
    id: 'pt_30',
    label: 'Personal Training (30 Days)',
    shortLabel: 'Personal Training (30d)',
    durationDays: 30,
    defaultAmount: 10000,
  },
  {
    id: 'custom',
    label: 'Custom Plan',
    shortLabel: 'Custom Plan',
    durationDays: 30,
    defaultAmount: 1500,
    description: 'Enter custom name, days & fee',
  },
];

export const PLAN_MAP: Record<PlanTierId, PlanTier> = PLAN_TIERS.reduce(
  (acc, plan) => {
    acc[plan.id] = plan;
    return acc;
  },
  {} as Record<PlanTierId, PlanTier>
);

export const DEFAULT_UPI_ID = '';

export const DEFAULT_ADMIN_PIN = '202600';

export const DEFAULT_WHATSAPP_CONNECTION: WhatsAppConnectionState = {
  isConnected: false,
  connectedPhone: '',
  connectedAt: undefined,
  method: 'qr_web',
  serverUrl: '',
  apiKey: '',
  autoDirectSend: false,
};

export const DEFAULT_TEMPLATES: MessageTemplates = {
  pre_expiry:
    'Hi {name}, your membership at R3 Fitness Studio ({plan}) expires today ({expiry}). Renew smoothly for {amount} via UPI ({upi}) to keep your gym training uninterrupted.',
  overdue:
    'Hi {name}, your gym fees for {plan} at R3 Fitness Studio are now overdue (expired on {expiry}). Please clear the pending amount of {amount} via UPI ({upi}) to renew your membership.',
  birthday:
    'Happy Birthday {name}! Wishing you strength, great health, and an amazing year ahead from everyone at R3 Fitness Studio!',
  festival_event:
    'Warm festive greetings {name}! ✨ Wishing you and your family health, strength, and joy from everyone at R3 Fitness Studio!',
};

export interface FestivalPreset {
  id: string;
  name: string;
  emoji: string;
  template: string;
}

export const FESTIVAL_PRESETS: FestivalPreset[] = [
  {
    id: 'pongal',
    name: 'Pongal',
    emoji: '🌾',
    template:
      'Happy Pongal {name}! 🌾 May this harvest season bring abundance, health, and joy to you and your loved ones. Warm wishes from R3 Fitness Studio!',
  },
  {
    id: 'diwali',
    name: 'Diwali',
    emoji: '✨',
    template:
      'Happy Diwali {name}! ✨ Wishing you and your family health, strength, and prosperity. Warm wishes from R3 Fitness Studio!',
  },
  {
    id: 'new_year',
    name: 'New Year',
    emoji: '🎆',
    template:
      'Happy New Year {name}! 🎆 May this year bring you incredible gains, vitality, and success in reaching all your fitness goals. Cheers from R3 Fitness Studio!',
  },
  {
    id: 'christmas',
    name: 'Christmas',
    emoji: '🎄',
    template:
      'Merry Christmas {name}! 🎄 Wishing you peace, joy, and good health this festive season from all of us at R3 Fitness Studio!',
  },
  {
    id: 'eid',
    name: 'Eid',
    emoji: '🌙',
    template:
      'Eid Mubarak {name}! 🌙 Wishing you and your family peace, happiness, and wellness from everyone at R3 Fitness Studio!',
  },
  {
    id: 'patriotic',
    name: 'Independence / Republic Day',
    emoji: '🇮🇳',
    template:
      'Happy Independence / Republic Day {name}! 🇮🇳 Celebrating the strength, unity, and spirit of our nation. Best wishes from R3 Fitness Studio!',
  },
  {
    id: 'anniversary',
    name: 'Gym Anniversary / Special Offer',
    emoji: '🎉',
    template:
      'Exciting news {name}! 🎉 R3 Fitness Studio is celebrating our gym milestone with exclusive renewal perks and training upgrades. Visit the front desk today!',
  },
  {
    id: 'custom_event',
    name: 'Custom Event / Holiday Notice',
    emoji: '📢',
    template:
      'Dear {name}, please note our special holiday schedule at R3 Fitness Studio: We are open regular morning hours and will resume normal operations tomorrow. Stay strong!',
  },
];

