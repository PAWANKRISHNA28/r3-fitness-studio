import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Layers,
  Lock,
  MessageSquareShare,
  Plus,
  Receipt,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { AddMemberModal } from './components/AddMemberModal';
import { AuditLogDrawer } from './components/AuditLogDrawer';
import { BulkQueueModal } from './components/BulkQueueModal';
import { ConnectWhatsAppModal } from './components/ConnectWhatsAppModal';
import { EditMemberModal } from './components/EditMemberModal';
import { ExcelStorageBar } from './components/ExcelStorageBar';
import { KpiStrip } from './components/KpiStrip';
import { LockScreen } from './components/LockScreen';
import { LuxuryAnimatedBackground } from './components/LuxuryAnimatedBackground';
import { MemberTable } from './components/MemberTable';
import { PaymentReceiptModal } from './components/PaymentReceiptModal';
import { QuickBillModal } from './components/QuickBillModal';
import { RenewModal } from './components/RenewModal';
import { SettingsModal } from './components/SettingsModal';
import { WhatsAppHub } from './components/WhatsAppHub';
import {
  DEFAULT_ADMIN_PIN,
  DEFAULT_TEMPLATES,
  DEFAULT_UPI_ID,
  DEFAULT_WHATSAPP_CONNECTION,
  PLAN_MAP,
} from './constants/plans';
import { useLocalStorage } from './hooks/useLocalStorage';
import {
  AuditLogEntry,
  EnrichedMember,
  FilterKey,
  Gender,
  Member,
  MemberActivityStatus,
  MessageTemplates,
  PaymentReceipt,
  PaymentRecord,
  PlanTierId,
  TemplateType,
  WhatsAppConnectionState,
  WhatsAppDispatchMode,
} from './types/gym';
import {
  enrichMember,
  formatDisplayDate,
  formatINR,
  toLocalIsoDate,
} from './utils/dateAndStatus';
import {
  buildExcelWorkbook,
  DEFAULT_EXCEL_FILENAME,
  downloadExcelFile,
  isFileSystemAccessSupported,
  parseExcelWorkbook,
  readWorkbookFromFileHandle,
  writeWorkbookToFileHandle,
} from './utils/excelEngine';
import {
  clearLinkedFileHandle,
  retrieveLinkedFileHandle,
  storeLinkedFileHandle,
  verifyHandlePermission,
} from './utils/fileHandleStore';
import {
  buildQuickBillWhatsAppMessage,
  canShareReceiptFile,
  copyPngBlobToClipboard,
  DEFAULT_RECEIPT_FOOTER,
  formatReceiptDateTime,
  generateReceiptNo,
  generateReceiptPngBlob,
  getReceiptFileName,
  openReceiptEmailForAttachment,
  sendReceiptViaEmailJs,
  triggerBlobDownload,
} from './utils/receipt';
import {
  hydrateMessageTemplate,
  openWhatsAppChat,
  setStoredDispatchMode,
} from './utils/whatsapp';
import {
  bulkUpsertLogsInSupabase,
  bulkUpsertMembersInSupabase,
  bulkUpsertReceiptsInSupabase,
  clearLogsInSupabase,
  CloudSyncStatus,
  deleteMemberInSupabase,
  fetchAllFromSupabase,
  isSupabaseConfigured,
  subscribeToR3LiveSync,
  SupabaseOpResult,
  upsertLogInSupabase,
  upsertMemberInSupabase,
  upsertReceiptInSupabase,
  upsertStudioSettingsInSupabase,
} from './lib/supabase';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function App() {
  // Fast LocalStorage Cache
  const [members, setMembers] = useLocalStorage<Member[]>('r3_members_v3', []);
  const [, setPayments] = useLocalStorage<PaymentRecord[]>(
    'r3_payments_v3',
    []
  );
  const [auditLogs, setAuditLogs] = useLocalStorage<AuditLogEntry[]>(
    'r3_audit_logs_v3',
    []
  );
  const [receipts, setReceipts] = useLocalStorage<PaymentReceipt[]>(
    'r3_receipts_v1',
    []
  );
  const [templates, setTemplates] = useLocalStorage<MessageTemplates>(
    'r3_templates_v3',
    DEFAULT_TEMPLATES
  );
  const [upiId, setUpiId] = useLocalStorage<string>(
    'r3_upi_v3',
    DEFAULT_UPI_ID
  );
  const [adminPin, setAdminPin] = useLocalStorage<string>(
    'r3_admin_pin_v1',
    DEFAULT_ADMIN_PIN
  );
  const [isLocked, setIsLocked] = useState<boolean>(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [whatsAppConn, setWhatsAppConn] =
    useLocalStorage<WhatsAppConnectionState>(
      'r3_whatsapp_conn_v1',
      DEFAULT_WHATSAPP_CONNECTION
    );
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  // Local Excel (.xlsx) Live Sync State
  const [excelHandle, setExcelHandle] = useState<FileSystemFileHandle | null>(
    null
  );
  const [excelFileName, setExcelFileName] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(null);

  // Supabase Multi-Device Real-Time Cloud Sync State
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('local_mode');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [selectedPreviewId, setSelectedPreviewId] = useState<string>('');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Member | null>(null);
  const [renewTarget, setRenewTarget] = useState<EnrichedMember | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceipt | null>(null);
  const [isQuickBillOpen, setIsQuickBillOpen] = useState(false);
  const [isBulkQueueOpen, setIsBulkQueueOpen] = useState(false);
  const [bulkQueueMode, setBulkQueueMode] = useState<
    'urgent_reminders' | 'festival_broadcast' | 'today_expiries' | 'birthday'
  >('urgent_reminders');
  const [broadcastQueueMembers, setBroadcastQueueMembers] = useState<
    EnrichedMember[]
  >([]);
  const [isAuditDrawerOpen, setIsAuditDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastKind, setToastKind] = useState<'info' | 'error' | 'success'>('info');
  const [toastAction, setToastAction] = useState<{
    label: string;
    onClick: () => void;
  } | null>(null);

  // WhatsApp Launch Mode: 'desktop' (WhatsApp Desktop App) vs 'web_popup' (Single Window)
  // Saved in localStorage only — not sent to Supabase to prevent schema column mismatch
  const [dispatchMode, setDispatchMode] = useLocalStorage<WhatsAppDispatchMode>(
    'r3_whatsapp_dispatch_mode',
    'desktop'
  );

  const handleToggleDispatchMode = (mode: WhatsAppDispatchMode) => {
    setDispatchMode(mode);
    setStoredDispatchMode(mode);
    showToast(
      mode === 'desktop' || mode === 'app'
        ? '⚡ WhatsApp Desktop App: Launches directly via whatsapp:// (0 browser tabs)'
        : '🌐 Web WhatsApp: Reuses 1 single dedicated window for all members'
    );
  };

  // Latest local state snapshot for first-sync auto-migration to Supabase
  const localSnapshotRef = useRef({
    members,
    receipts,
    auditLogs,
    upiId,
    adminPin,
    templates,
  });
  localSnapshotRef.current = {
    members,
    receipts,
    auditLogs,
    upiId,
    adminPin,
    templates,
  };

  // PWA Standalone & Install Prompt State
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(false);
  const [isAppInstalled, setIsAppInstalled] = useState<boolean>(false);

  const showToast = useCallback(
    (
      msg: string,
      kind: 'info' | 'error' | 'success' = 'info',
      action?: { label: string; onClick: () => void }
    ) => {
      setToastKind(kind);
      setToastMessage(msg);
      setToastAction(action || null);
      window.setTimeout(
        () => {
          setToastMessage((current) => {
            if (current === msg) {
              setToastAction(null);
              return null;
            }
            return current;
          });
        },
        action ? 9000 : kind === 'error' ? 7000 : 3600
      );
    },
    []
  );

  // Forward declaration ref for syncFromCloud
  const syncFromCloudRef = useRef<(isManualRetry?: boolean) => Promise<void>>(
    async () => {}
  );

  // Monitors Supabase mutations & surfaces any RLS / network / key errors clearly
  const trackSupabaseOp = useCallback(
    (opPromise: Promise<SupabaseOpResult>) => {
      if (!isSupabaseConfigured) return;
      void opPromise.then((res) => {
        if (!res.ok && res.error) {
          setCloudStatus('sync_error');
          setCloudError(res.error);
          setSyncErrorMessage(res.error);
          showToast(`Supabase Sync Error: ${res.error}`, 'error', {
            label: 'Retry Sync',
            onClick: () => {
              void syncFromCloudRef.current(true);
            },
          });
        } else if (res.ok) {
          setCloudError(null);
          setSyncErrorMessage(null);
          setCloudStatus('cloud_live');
        }
      });
    },
    [showToast]
  );

  // Helper to safely write the 4-sheet workbook to the linked Excel file handle on disk
  const writeToExcel = useCallback(
    async (
      targetMembers: Member[],
      targetLogs: AuditLogEntry[],
      targetUpi: string,
      targetTemplates: MessageTemplates,
      overrideHandle?: FileSystemFileHandle | null,
      targetPin?: string,
      targetReceipts?: PaymentReceipt[]
    ): Promise<boolean> => {
      const handle = overrideHandle ?? excelHandle;
      if (!handle) return false;

      try {
        setIsSyncing(true);
        const hasPerm = await verifyHandlePermission(handle, 'readwrite');
        if (!hasPerm) {
          setIsSyncing(false);
          return false;
        }

        const wb = buildExcelWorkbook(
          targetMembers,
          targetLogs,
          {
            gymName: 'R3 Fitness Studio',
            upiId: targetUpi,
            adminPin: targetPin ?? adminPin,
            templates: targetTemplates,
          },
          targetReceipts ?? receipts
        );

        await writeWorkbookToFileHandle(handle, wb);

        const now = new Date();
        const timeStr = now.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setLastSyncedTime(`Synced at ${timeStr}`);
        return true;
      } catch (err) {
        console.error('Failed to write to local Excel file:', err);
        showToast('Notice: Could not auto-save to linked Excel file on disk.');
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [excelHandle, adminPin, receipts]
  );

  // Auto-reconnect to linked Excel file handle stored in IndexedDB on page load
  useEffect(() => {
    let isMounted = true;

    async function initExcelHandle() {
      if (!isFileSystemAccessSupported()) return;

      try {
        const savedHandle = await retrieveLinkedFileHandle();
        if (!savedHandle || !isMounted) return;

        const hasPerm = await verifyHandlePermission(savedHandle, 'readwrite');
        if (hasPerm && isMounted) {
          setExcelHandle(savedHandle);
          setExcelFileName(savedHandle.name);

          try {
            const parsed = await readWorkbookFromFileHandle(savedHandle);
            if (isMounted) {
              if (parsed.members.length > 0) {
                setMembers(parsed.members);
              }
              if (parsed.auditLogs.length > 0) {
                setAuditLogs(parsed.auditLogs);
              }
              if (parsed.receipts && parsed.receipts.length > 0) {
                setReceipts(parsed.receipts);
              }
              if (parsed.settings?.upiId !== undefined) {
                setUpiId(parsed.settings.upiId);
              }
              if (parsed.settings?.templates) {
                setTemplates((prev) => ({
                  ...prev,
                  ...parsed.settings?.templates,
                }));
              }
              setLastSyncedTime('Restored from disk');
            }
          } catch (readErr) {
            console.warn('Could not read existing workbook contents:', readErr);
          }
        }
      } catch (err) {
        console.warn('Auto-relink error on load:', err);
      }
    }

    initExcelHandle();
    return () => {
      isMounted = false;
    };
  }, [setAuditLogs, setMembers, setReceipts, setTemplates, setUpiId]);

  // Supabase Startup Test Query, Auto-Migration & Cloud Hydration
  const syncFromCloud = useCallback(
    async (isManualRetry = false) => {
      if (!isSupabaseConfigured) {
        setCloudStatus('local_mode');
        setCloudError(null);
        setSyncErrorMessage('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env');
        if (isManualRetry) {
          showToast(
            'Supabase is not configured: Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.',
            'error'
          );
        }
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudStatus('local_mode');
        const offlineErr = 'Browser is offline. Running in Local Mode.';
        setCloudError(offlineErr);
        setSyncErrorMessage(offlineErr);
        if (isManualRetry) {
          showToast(offlineErr, 'error');
        }
        return;
      }

      const data = await fetchAllFromSupabase();

      if (!data.ok) {
        const errMsg = data.error || 'Could not reach Supabase tables.';
        setCloudStatus('sync_error');
        setCloudError(errMsg);
        setSyncErrorMessage(errMsg);
        showToast(`Supabase Sync Error: ${errMsg}`, 'error', {
          label: 'Retry Sync',
          onClick: () => {
            void syncFromCloudRef.current(true);
          },
        });
        return;
      }

      // Successful studio_settings test query + table fetch -> Cloud Live!
      setCloudError(null);
      setSyncErrorMessage(null);
      setCloudStatus('cloud_live');

      const local = localSnapshotRef.current;

      // AUTO-MIGRATE EXISTING LOCAL DATA IF SUPABASE MEMBERS TABLE IS EMPTY (count === 0)
      if (data.members.length === 0) {
        const hasLocalRecords =
          local.members.length > 0 ||
          local.receipts.length > 0 ||
          local.auditLogs.length > 0;

        if (hasLocalRecords) {
          const [mRes, rRes, lRes, sRes] = await Promise.all([
            bulkUpsertMembersInSupabase(local.members),
            bulkUpsertReceiptsInSupabase(local.receipts),
            bulkUpsertLogsInSupabase(local.auditLogs),
            upsertStudioSettingsInSupabase({
              upiId: local.upiId,
              adminPin: local.adminPin,
              templates: local.templates,
            }),
          ]);

          const migrationError =
            mRes.error || rRes.error || lRes.error || sRes.error;
          if (migrationError) {
            setCloudStatus('sync_error');
            setCloudError(migrationError);
            setSyncErrorMessage(migrationError);
            showToast(`Supabase Auto-Sync Error: ${migrationError}`, 'error', {
              label: 'Retry Sync',
              onClick: () => {
                void syncFromCloudRef.current(true);
              },
            });
            return;
          }

          showToast(
            `Cloud Live — Migrated ${local.members.length} local member(s) & ${local.receipts.length} receipt(s) to Supabase!`
          );
        } else if (isManualRetry) {
          showToast('Supabase Cloud Live — Connected & up to date');
        }
      } else {
        setMembers(data.members);
        if (data.receipts.length > 0) {
          setReceipts(data.receipts);
        } else if (local.receipts.length > 0) {
          trackSupabaseOp(bulkUpsertReceiptsInSupabase(local.receipts));
        }
        if (data.auditLogs.length > 0) {
          setAuditLogs(data.auditLogs);
        } else if (local.auditLogs.length > 0) {
          trackSupabaseOp(bulkUpsertLogsInSupabase(local.auditLogs));
        }
        if (isManualRetry) {
          showToast(`Cloud Live — Synced ${data.members.length} members from Supabase`);
        }
      }

      // Hydrate Studio Settings (id = 1) when populated on Supabase
      if (data.settings) {
        if (data.settings.upiId) {
          setUpiId(data.settings.upiId);
        }
        if (data.settings.adminPin) {
          setAdminPin(data.settings.adminPin);
        }
        if (data.settings.templates) {
          setTemplates((prev) => ({
            ...prev,
            ...(data.settings?.templates?.pre_expiry
              ? { pre_expiry: data.settings.templates.pre_expiry }
              : {}),
            ...(data.settings?.templates?.overdue
              ? { overdue: data.settings.templates.overdue }
              : {}),
            ...(data.settings?.templates?.birthday
              ? { birthday: data.settings.templates.birthday }
              : {}),
            ...(data.settings?.templates?.festival_event
              ? { festival_event: data.settings.templates.festival_event }
              : {}),
          }));
        }
      }
    },
    [
      setAdminPin,
      setAuditLogs,
      setMembers,
      setReceipts,
      setTemplates,
      setUpiId,
      showToast,
      trackSupabaseOp,
    ]
  );

  syncFromCloudRef.current = syncFromCloud;

  // Supabase Two-Way Real-Time Cloud Sync (Initial Fetch + 'r3-live-sync' Channel)
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setCloudStatus('local_mode');
      return;
    }

    void syncFromCloud(false);

    const unsubscribe = subscribeToR3LiveSync({
      onMemberUpsert: (incoming) => {
        setMembers((prev) => {
          const exists = prev.some((m) => m.id === incoming.id);
          return exists
            ? prev.map((m) => (m.id === incoming.id ? incoming : m))
            : [incoming, ...prev];
        });
      },
      onMemberDelete: (deletedId) => {
        setMembers((prev) => prev.filter((m) => m.id !== deletedId));
      },
      onReceiptUpsert: (incoming) => {
        setReceipts((prev) => {
          const exists = prev.some((r) => r.receiptNo === incoming.receiptNo);
          return exists
            ? prev.map((r) => (r.receiptNo === incoming.receiptNo ? incoming : r))
            : [incoming, ...prev];
        });
        setActiveReceipt((curr) =>
          curr && curr.receiptNo === incoming.receiptNo ? incoming : curr
        );
      },
      onReceiptDelete: (deletedNo) => {
        setReceipts((prev) => prev.filter((r) => r.receiptNo !== deletedNo));
      },
      onLogUpsert: (incoming) => {
        setAuditLogs((prev) => {
          const exists = prev.some((l) => l.id === incoming.id);
          return exists
            ? prev.map((l) => (l.id === incoming.id ? incoming : l))
            : [incoming, ...prev];
        });
      },
      onLogDelete: (deletedId) => {
        setAuditLogs((prev) => prev.filter((l) => l.id !== deletedId));
      },
      onSettingsUpdate: (incoming) => {
        if (incoming.upiId !== undefined) {
          setUpiId(incoming.upiId);
        }
        if (incoming.adminPin) {
          setAdminPin(incoming.adminPin);
        }
        if (incoming.templates) {
          setTemplates((prev) => ({
            ...prev,
            ...(incoming.templates?.pre_expiry
              ? { pre_expiry: incoming.templates.pre_expiry }
              : {}),
            ...(incoming.templates?.overdue
              ? { overdue: incoming.templates.overdue }
              : {}),
            ...(incoming.templates?.birthday
              ? { birthday: incoming.templates.birthday }
              : {}),
            ...(incoming.templates?.festival_event
              ? { festival_event: incoming.templates.festival_event }
              : {}),
          }));
        }
      },
      onChannelError: (msg) => {
        setCloudStatus('sync_error');
        setCloudError(msg);
        setSyncErrorMessage(msg);
      },
    });

    const handleOffline = () => {
      setCloudStatus('local_mode');
      const offMsg = 'Offline — changes cached locally.';
      setCloudError(offMsg);
      setSyncErrorMessage(offMsg);
    };
    const handleOnline = () => {
      void syncFromCloud(false);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      unsubscribe();
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [
    setAdminPin,
    setAuditLogs,
    setMembers,
    setReceipts,
    setTemplates,
    setUpiId,
    syncFromCloud,
  ]);

  // Progressive Web App (PWA) Install Prompt & Standalone Mode Detection
  useEffect(() => {
    const checkStandalone = () => {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone ===
          true ||
        document.referrer.includes('android-app://');
      setIsStandalone(Boolean(isStandaloneMode));
    };

    checkStandalone();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsAppInstalled(true);
      showToast('R3 Fitness Studio installed successfully!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) {
      showToast('To install, open your browser menu and choose "Install R3 Fitness"');
      return;
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        showToast('Installing R3 Fitness Studio...');
      }
      setDeferredPrompt(null);
    } catch (err) {
      console.error('Install prompt error:', err);
    }
  };

  // Live Status Engine evaluation
  const enrichedMembers = useMemo(() => {
    const now = new Date();
    return members
      .map((m) => enrichMember(m, now))
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [members]);

  const birthdayMembers = useMemo(
    () => enrichedMembers.filter((m) => m.isBirthdayToday),
    [enrichedMembers]
  );

  const expiringTodayMembers = useMemo(
    () =>
      enrichedMembers.filter(
        (m) => m.status === 'Active' && m.daysRemaining === 0
      ),
    [enrichedMembers]
  );

  const statusCounts = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let expired = 0;
    let pendingDues = 0;
    let memberActive = 0;
    let memberInactive = 0;

    for (const m of enrichedMembers) {
      if (m.status === 'Inactive') {
        memberInactive += 1;
        continue;
      }

      memberActive += 1;
      if (m.feeStatus === 'active') active += 1;
      else if (m.feeStatus === 'expiring') {
        expiring += 1;
        pendingDues += m.amount;
      } else {
        expired += 1;
        pendingDues += m.amount;
      }
    }

    return {
      all: enrichedMembers.length,
      memberActive,
      memberInactive,
      expiringToday: expiringTodayMembers.length,
      active,
      expiring,
      expired,
      dues: expiring + expired,
      pendingDues,
      birthday: birthdayMembers.length,
      male: enrichedMembers.filter((m) => (m.gender || 'Male') === 'Male').length,
      female: enrichedMembers.filter((m) => m.gender === 'Female').length,
    };
  }, [enrichedMembers, birthdayMembers, expiringTodayMembers]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return enrichedMembers.filter((m) => {
      if (activeFilter === 'status_active' && m.status !== 'Active') return false;
      if (activeFilter === 'inactive' && m.status !== 'Inactive') return false;
      if (activeFilter === 'birthday' && !m.isBirthdayToday) return false;
      if (
        activeFilter === 'expiring_today' &&
        (m.status !== 'Active' || m.daysRemaining !== 0)
      ) {
        return false;
      }
      if (
        activeFilter === 'active' &&
        (m.status !== 'Active' || m.feeStatus !== 'active')
      ) {
        return false;
      }
      if (
        activeFilter === 'expiring' &&
        (m.status !== 'Active' || m.feeStatus !== 'expiring')
      ) {
        return false;
      }
      if (
        activeFilter === 'expired' &&
        (m.status !== 'Active' || m.feeStatus !== 'expired')
      ) {
        return false;
      }
      if (
        activeFilter === 'dues' &&
        (m.status !== 'Active' ||
          (m.feeStatus !== 'expiring' && m.feeStatus !== 'expired'))
      ) {
        return false;
      }
      if (activeFilter === 'male' && (m.gender || 'Male') !== 'Male') return false;
      if (activeFilter === 'female' && m.gender !== 'Female') return false;

      if (!query) return true;

      const cleanPhone = m.phone.replace(/\D/g, '');
      const cleanQueryDigits = query.replace(/\D/g, '');

      return (
        m.name.toLowerCase().includes(query) ||
        m.phone.toLowerCase().includes(query) ||
        (cleanQueryDigits.length > 0 && cleanPhone.includes(cleanQueryDigits))
      );
    });
  }, [enrichedMembers, activeFilter, searchQuery]);

  const urgentMembers = useMemo(
    () =>
      enrichedMembers.filter(
        (m) =>
          m.status === 'Active' &&
          (m.feeStatus === 'expiring' || m.feeStatus === 'expired')
      ),
    [enrichedMembers]
  );

  // Add Member Handler (Auto-writes to Excel)
  const handleAddMember = (payload: {
    name: string;
    phone: string;
    gender?: Gender;
    status?: MemberActivityStatus;
    email?: string;
    dob?: string;
    planId: PlanTierId;
    planName?: string;
    customDurationDays?: number;
    amount: number;
    startDate: string;
    endDate: string;
  }) => {
    const maxNum = members.reduce((max, m) => {
      const numericPart = Number(m.id.replace(/\D/g, ''));
      return Number.isFinite(numericPart) && numericPart > max
        ? numericPart
        : max;
    }, 1000);
    const nextId = `R3-${maxNum + 1}`;
    const plan = PLAN_MAP[payload.planId];
    const todayIso = toLocalIsoDate();
    const effectivePlanName =
      payload.planName || (plan ? plan.label : 'Custom Plan');

    const newMember: Member = {
      id: nextId,
      name: payload.name,
      gender: payload.gender || 'Male',
      status: payload.status || 'Active',
      phone: payload.phone,
      email: payload.email,
      dob: payload.dob,
      planId: payload.planId,
      planName: effectivePlanName,
      customDurationDays: payload.customDurationDays,
      amount: payload.amount,
      startDate: payload.startDate,
      endDate: payload.endDate,
      lastPaymentDate: todayIso,
      lastPaymentAmount: payload.amount,
    };

    const payment: PaymentRecord = {
      id: `PAY-${Date.now()}`,
      memberId: nextId,
      memberName: payload.name,
      amount: payload.amount,
      date: todayIso,
      planName: effectivePlanName,
      kind: 'new',
    };

    const nowIso = new Date().toISOString();
    const newReceipt: PaymentReceipt = {
      receiptNo: generateReceiptNo(receipts, todayIso),
      memberId: nextId,
      memberName: payload.name,
      phone: payload.phone,
      email: payload.email,
      planName: effectivePlanName,
      subTotal: payload.amount,
      discount: 0,
      amount: payload.amount,
      startDate: payload.startDate,
      endDate: payload.endDate,
      validityText: `${formatDisplayDate(payload.startDate)} to ${formatDisplayDate(payload.endDate)}`,
      paymentDate: todayIso,
      receiptDateTime: formatReceiptDateTime(nowIso),
      paymentMethod: 'UPI / GPay',
      paymentStatus: 'PAID',
      notes: DEFAULT_RECEIPT_FOOTER,
      kind: 'new',
      createdAt: nowIso,
    };

    const updatedMembers = [newMember, ...members];
    const updatedReceipts = [newReceipt, ...receipts];
    setMembers(updatedMembers);
    setPayments((prev) => [payment, ...prev]);
    setReceipts(updatedReceipts);
    setSelectedPreviewId(nextId);
    setActiveReceipt(newReceipt);
    showToast(
      `Enrolled ${payload.name} — ${formatINR(payload.amount)} collected`
    );
    trackSupabaseOp(upsertMemberInSupabase(newMember));
    trackSupabaseOp(upsertReceiptInSupabase(newReceipt));
    writeToExcel(
      updatedMembers,
      auditLogs,
      upiId,
      templates,
      null,
      adminPin,
      updatedReceipts
    );
  };

  // Renew Member Handler (Auto-writes to Excel, Supabase & Auto-opens Official Payment Receipt)
  const handleConfirmRenew = (payload: {
    memberId: string;
    planId: PlanTierId;
    planName?: string;
    customDurationDays?: number;
    amount: number;
    newStartDate: string;
    newEndDate: string;
  }) => {
    const plan = PLAN_MAP[payload.planId];
    const todayIso = toLocalIsoDate();
    let renewedName = '';
    let renewedPhone = '';
    let renewedEmail: string | undefined;
    let renewedMemberRecord: Member | null = null;
    const effectivePlanName =
      payload.planName || (plan ? plan.label : 'Custom Plan');

    const updatedMembers = members.map((m) => {
      if (m.id !== payload.memberId) return m;
      renewedName = m.name;
      renewedPhone = m.phone;
      renewedEmail = m.email;
      const updatedMember: Member = {
        ...m,
        planId: payload.planId,
        planName: effectivePlanName,
        customDurationDays: payload.customDurationDays,
        amount: payload.amount,
        startDate: payload.newStartDate,
        endDate: payload.newEndDate,
        lastPaymentDate: todayIso,
        lastPaymentAmount: payload.amount,
      };
      renewedMemberRecord = updatedMember;
      return updatedMember;
    });

    const payment: PaymentRecord = {
      id: `PAY-${Date.now()}`,
      memberId: payload.memberId,
      memberName: renewedName || payload.memberId,
      amount: payload.amount,
      date: todayIso,
      planName: effectivePlanName,
      kind: 'renewal',
    };

    const nowIso = new Date().toISOString();
    const renewalReceipt: PaymentReceipt = {
      receiptNo: generateReceiptNo(receipts, todayIso),
      memberId: payload.memberId,
      memberName: renewedName || 'Member',
      phone: renewedPhone,
      email: renewedEmail,
      planName: effectivePlanName,
      subTotal: payload.amount,
      discount: 0,
      amount: payload.amount,
      startDate: payload.newStartDate,
      endDate: payload.newEndDate,
      validityText: `${formatDisplayDate(payload.newStartDate)} to ${formatDisplayDate(payload.newEndDate)}`,
      paymentDate: todayIso,
      receiptDateTime: formatReceiptDateTime(nowIso),
      paymentMethod: 'UPI / GPay',
      paymentStatus: 'PAID',
      notes: DEFAULT_RECEIPT_FOOTER,
      kind: 'renewal',
      createdAt: nowIso,
    };

    const updatedReceipts = [renewalReceipt, ...receipts];
    setMembers(updatedMembers);
    setPayments((prev) => [payment, ...prev]);
    setReceipts(updatedReceipts);
    setActiveReceipt(renewalReceipt);
    showToast(
      `Renewed ${renewedName || 'member'} through ${formatDisplayDate(payload.newEndDate)}`
    );
    if (renewedMemberRecord) {
      trackSupabaseOp(upsertMemberInSupabase(renewedMemberRecord));
    }
    trackSupabaseOp(upsertReceiptInSupabase(renewalReceipt));
    writeToExcel(
      updatedMembers,
      auditLogs,
      upiId,
      templates,
      null,
      adminPin,
      updatedReceipts
    );
  };

  // Upsert helper so editing a receipt (even its Receipt No.) updates the exact record cleanly
  const upsertReceiptList = (
    list: PaymentReceipt[],
    updated: PaymentReceipt,
    previousReceiptNo?: string
  ): PaymentReceipt[] => {
    const idx = list.findIndex(
      (r) =>
        (previousReceiptNo && r.receiptNo === previousReceiptNo) ||
        r.receiptNo === updated.receiptNo ||
        (r.memberId === updated.memberId && r.createdAt === updated.createdAt)
    );
    if (idx === -1) {
      return [updated, ...list];
    }
    const next = [...list];
    next[idx] = updated;
    return next;
  };

  // Save edited custom receipt record to localStorage, Supabase & Excel Receipts sheet
  const handleSaveReceipt = (updated: PaymentReceipt) => {
    const prevNo = activeReceipt?.receiptNo;
    const updatedReceipts = upsertReceiptList(receipts, updated, prevNo);
    setReceipts(updatedReceipts);
    setActiveReceipt(updated);
    showToast(`Receipt ${updated.receiptNo} saved & synced`);
    trackSupabaseOp(upsertReceiptInSupabase(updated, prevNo));
    writeToExcel(
      members,
      auditLogs,
      upiId,
      templates,
      null,
      adminPin,
      updatedReceipts
    );
  };

  // Re-open or synthesize the latest Payment Receipt for any member in the roster
  const handleViewMemberReceipt = (member: EnrichedMember) => {
    const existing = receipts.find((r) => r.memberId === member.id);
    if (existing) {
      setActiveReceipt({
        ...existing,
        email: existing.email || member.email,
      });
      return;
    }

    const paymentDate = member.lastPaymentDate || member.startDate || toLocalIsoDate();
    const baseAmount = member.lastPaymentAmount || member.amount;
    const nowIso = new Date().toISOString();
    const generated: PaymentReceipt = {
      receiptNo: generateReceiptNo(receipts, paymentDate),
      memberId: member.id,
      memberName: member.name,
      phone: member.phone,
      email: member.email,
      planName: member.planName,
      subTotal: baseAmount,
      discount: 0,
      amount: baseAmount,
      startDate: member.startDate,
      endDate: member.endDate,
      validityText: `${formatDisplayDate(member.startDate)} to ${formatDisplayDate(member.endDate)}`,
      paymentDate,
      receiptDateTime: formatReceiptDateTime(nowIso),
      paymentMethod: 'UPI / GPay',
      paymentStatus: 'PAID',
      notes: DEFAULT_RECEIPT_FOOTER,
      kind: 'new',
      createdAt: nowIso,
    };

    const updatedReceipts = [generated, ...receipts];
    setReceipts(updatedReceipts);
    setActiveReceipt(generated);
    trackSupabaseOp(upsertReceiptInSupabase(generated));
    writeToExcel(
      members,
      auditLogs,
      upiId,
      templates,
      null,
      adminPin,
      updatedReceipts
    );
  };

  // Send Payment Receipt PNG Image on WhatsApp (Native Share Sheet on Mobile/PWA, Clipboard + whatsapp:// on Desktop PC)
  const handleSendReceiptWhatsApp = async (
    receipt: PaymentReceipt,
    cardElement: HTMLElement | null
  ) => {
    const prevNo = activeReceipt?.receiptNo;
    const updatedReceipts = upsertReceiptList(receipts, receipt, prevNo);
    setReceipts(updatedReceipts);
    setActiveReceipt(receipt);
    trackSupabaseOp(upsertReceiptInSupabase(receipt, prevNo));

    let blob: Blob;
    try {
      blob = await generateReceiptPngBlob(receipt, cardElement);
    } catch (err) {
      console.error('Failed to generate receipt PNG:', err);
      showToast('Could not generate receipt PNG image.', 'error');
      return;
    }

    const fileName = getReceiptFileName(receipt.receiptNo);
    const receiptFile = new File([blob], fileName, { type: 'image/png' });

    // Mobile / PWA: Trigger native share sheet with PNG file attached
    if (canShareReceiptFile(receiptFile)) {
      try {
        await navigator.share({
          files: [receiptFile],
          title: 'R3 Fitness Studio Receipt',
        });
        showToast(`Receipt PNG shared for ${receipt.memberName}!`);
      } catch (shareErr) {
        if ((shareErr as Error)?.name === 'AbortError') {
          return; // User cancelled share sheet
        }
        // Fallback: download PNG + open member's WhatsApp chat directly
        triggerBlobDownload(blob, fileName);
        openWhatsAppChat(receipt.phone, '', dispatchMode);
        showToast('Receipt PNG saved — attach it in WhatsApp to send.');
      }
    } else {
      // Desktop PC: Copy PNG Blob to system clipboard & open native WhatsApp chat with zero text clutter
      const copied = await copyPngBlobToClipboard(blob);
      if (!copied) {
        triggerBlobDownload(blob, fileName);
      }

      openWhatsAppChat(receipt.phone, '', dispatchMode);

      if (copied) {
        showToast('Receipt Image Copied! Press Ctrl + V in WhatsApp to send.');
      } else {
        showToast(
          'Receipt PNG downloaded — drag & drop or paste it in WhatsApp to send.'
        );
      }
    }

    const logEntry: AuditLogEntry = {
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      memberId: receipt.memberId,
      memberName: receipt.memberName,
      phone: receipt.phone,
      templateType: 'payment_receipt',
      amount: receipt.amount,
      upiId: upiId.trim() || 'Not configured',
      message: `Official Payment Receipt PNG (${fileName}) — ${formatINR(receipt.amount)}`,
    };

    const updatedLogs = [logEntry, ...auditLogs];
    setAuditLogs(updatedLogs);
    trackSupabaseOp(upsertLogInSupabase(logEntry));
    writeToExcel(
      members,
      updatedLogs,
      upiId,
      templates,
      null,
      adminPin,
      updatedReceipts
    );
  };

  // 1-Click Automatic Email Receipt Dispatch via EmailJS (with compressed JPEG card embedded)
  const handleSendReceiptEmail = async (
    receipt: PaymentReceipt,
    cardElement: HTMLElement | null
  ) => {
    const recipientEmail = (receipt.email || '').trim();
    if (!recipientEmail) {
      showToast("Please enter the client's email address first.", 'error');
      return;
    }

    const prevNo = activeReceipt?.receiptNo;
    const updatedReceipts = upsertReceiptList(receipts, receipt, prevNo);
    setReceipts(updatedReceipts);
    setActiveReceipt(receipt);
    trackSupabaseOp(upsertReceiptInSupabase(receipt, prevNo));

    const result = await sendReceiptViaEmailJs(receipt, cardElement);

    if (result.ok) {
      showToast(`Exact receipt image sent to ${recipientEmail}! ✓`, 'success');

      const logEntry: AuditLogEntry = {
        id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        memberId: receipt.memberId,
        memberName: receipt.memberName,
        phone: recipientEmail,
        templateType: 'auto_email_receipt',
        amount: receipt.amount,
        upiId: upiId.trim() || 'Not configured',
        message: `Auto Email Receipt (${receipt.receiptNo}) — ${formatINR(receipt.amount)}`,
      };

      const updatedLogs = [logEntry, ...auditLogs];
      setAuditLogs(updatedLogs);
      trackSupabaseOp(upsertLogInSupabase(logEntry));
      writeToExcel(
        members,
        updatedLogs,
        upiId,
        templates,
        null,
        adminPin,
        updatedReceipts
      );
      return;
    }

    // If Supabase Storage upload fails, surface the exact error message in a toast immediately
    if (result.storageError) {
      showToast(
        `Supabase Storage upload failed: ${result.error || 'bucket or RLS error'}`,
        'error'
      );
      return;
    }

    // Fallback if EmailJS keys are unconfigured or quota/network error occurs
    if (result.unconfigured) {
      showToast(
        'EmailJS not configured in .env yet — opening mail app fallback.',
        'error'
      );
    } else {
      showToast(
        `EmailJS error: ${result.error || 'delivery failed'} — opening mail app fallback.`,
        'error'
      );
    }

    openReceiptEmailForAttachment(receipt);
  };

  // Save standalone Quick Bill into payment_receipts history (localStorage + Supabase + Excel)
  const handleSaveQuickBill = (
    bill: PaymentReceipt,
    previousReceiptNo?: string
  ) => {
    const updatedReceipts = upsertReceiptList(receipts, bill, previousReceiptNo);
    setReceipts(updatedReceipts);
    trackSupabaseOp(upsertReceiptInSupabase(bill, previousReceiptNo));
    writeToExcel(
      members,
      auditLogs,
      upiId,
      templates,
      null,
      adminPin,
      updatedReceipts
    );
    return updatedReceipts;
  };

  // Quick Bill WhatsApp Dispatch: saves bill & opens single WhatsApp message with formatted summary
  const handleSendQuickBillWhatsApp = (
    bill: PaymentReceipt,
    previousReceiptNo?: string
  ) => {
    const updatedReceipts = handleSaveQuickBill(bill, previousReceiptNo);
    const formattedMessage = buildQuickBillWhatsAppMessage(bill);
    openWhatsAppChat(bill.phone, formattedMessage, dispatchMode);

    const logEntry: AuditLogEntry = {
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      memberId: bill.memberId,
      memberName: bill.memberName,
      phone: bill.phone,
      templateType: 'payment_receipt',
      amount: bill.amount,
      upiId: upiId.trim() || 'Not configured',
      message: `Quick Bill WhatsApp (${bill.receiptNo}) — ${formatINR(bill.amount)}`,
    };

    const updatedLogs = [logEntry, ...auditLogs];
    setAuditLogs(updatedLogs);
    trackSupabaseOp(upsertLogInSupabase(logEntry));
    writeToExcel(
      members,
      updatedLogs,
      upiId,
      templates,
      null,
      adminPin,
      updatedReceipts
    );
    showToast(`Opened WhatsApp bill for ${bill.memberName} & saved to history`, 'success');
  };

  // Quick Bill Email Dispatch via EmailJS: saves bill & sends branded PNG receipt
  const handleSendQuickBillEmail = async (
    bill: PaymentReceipt,
    cardElement: HTMLElement | null,
    previousReceiptNo?: string
  ) => {
    const recipientEmail = (bill.email || '').trim();
    if (!recipientEmail) {
      showToast('Please enter an email address to email the bill.', 'error');
      return;
    }

    const updatedReceipts = handleSaveQuickBill(bill, previousReceiptNo);
    const result = await sendReceiptViaEmailJs(bill, cardElement);

    if (result.ok) {
      showToast(`Bill ${bill.receiptNo} emailed to ${recipientEmail}! ✓`, 'success');

      const logEntry: AuditLogEntry = {
        id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: new Date().toISOString(),
        memberId: bill.memberId,
        memberName: bill.memberName,
        phone: recipientEmail,
        templateType: 'auto_email_receipt',
        amount: bill.amount,
        upiId: upiId.trim() || 'Not configured',
        message: `Quick Bill Emailed (${bill.receiptNo}) — ${formatINR(bill.amount)}`,
      };

      const updatedLogs = [logEntry, ...auditLogs];
      setAuditLogs(updatedLogs);
      trackSupabaseOp(upsertLogInSupabase(logEntry));
      writeToExcel(
        members,
        updatedLogs,
        upiId,
        templates,
        null,
        adminPin,
        updatedReceipts
      );
      return;
    }

    if (result.storageError) {
      showToast(
        `Supabase Storage upload failed: ${result.error || 'bucket or RLS error'}`,
        'error'
      );
      return;
    }

    if (result.unconfigured) {
      showToast(
        'EmailJS not configured in .env yet — opening mail app fallback.',
        'error'
      );
    } else {
      showToast(
        `EmailJS error: ${result.error || 'delivery failed'} — opening mail app fallback.`,
        'error'
      );
    }

    openReceiptEmailForAttachment(bill);
  };

  // Edit Member Handler (Auto-writes to Excel & Supabase)
  const handleSaveEditedMember = (updated: Member) => {
    const updatedMembers = members.map((m) =>
      m.id === updated.id ? updated : m
    );
    setMembers(updatedMembers);
    showToast(`Updated details for ${updated.name}`);
    trackSupabaseOp(upsertMemberInSupabase(updated));
    writeToExcel(updatedMembers, auditLogs, upiId, templates);
  };

  // Delete Member Handler (Auto-writes to Excel & Supabase)
  const handleDeleteMember = (memberId: string, memberName: string) => {
    const updatedMembers = members.filter((m) => m.id !== memberId);
    setMembers(updatedMembers);
    if (selectedPreviewId === memberId) {
      setSelectedPreviewId(updatedMembers[0]?.id || '');
    }
    showToast(`Removed ${memberName} from roster`);
    trackSupabaseOp(deleteMemberInSupabase(memberId));
    writeToExcel(updatedMembers, auditLogs, upiId, templates);
  };

  // Quick 1-click Member Status Toggle (Active vs Inactive)
  const handleToggleMemberStatus = (member: EnrichedMember) => {
    const nextStatus: MemberActivityStatus =
      member.status === 'Inactive' ? 'Active' : 'Inactive';
    const updated: Member = {
      ...member,
      status: nextStatus,
    };
    const updatedMembers = members.map((m) =>
      m.id === member.id ? updated : m
    );
    setMembers(updatedMembers);
    trackSupabaseOp(upsertMemberInSupabase(updated));
    writeToExcel(updatedMembers, auditLogs, upiId, templates);
    showToast(
      nextStatus === 'Active'
        ? `✅ Marked ${member.name} as Active (Regular)`
        : `⏸️ Marked ${member.name} as Inactive (Stopped / Left)`,
      'info'
    );
  };

  // Direct WhatsApp Dispatch + Audit Log (Auto-writes to Excel)
  const handleDispatchWhatsApp = async (
    member: EnrichedMember,
    overrideTemplate?: TemplateType
  ) => {
    const templateType: TemplateType =
      overrideTemplate ||
      (member.feeStatus === 'expired' ? 'overdue' : 'pre_expiry');

    const templateString =
      templates[templateType] || DEFAULT_TEMPLATES[templateType] || '';
    const hydratedMessage = hydrateMessageTemplate(
      templateString,
      member,
      upiId
    );

    // If connected via server gateway with auto direct send enabled, attempt background API POST dispatch first
    let dispatchedViaServer = false;
    if (
      whatsAppConn.isConnected &&
      whatsAppConn.method === 'server_gateway' &&
      whatsAppConn.autoDirectSend &&
      whatsAppConn.serverUrl
    ) {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (whatsAppConn.apiKey) {
          headers['Authorization'] = `Bearer ${whatsAppConn.apiKey}`;
        }
        const res = await fetch(whatsAppConn.serverUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            phone: member.phone,
            message: hydratedMessage,
            memberId: member.id,
            memberName: member.name,
            templateType,
          }),
        });
        if (res.ok) {
          dispatchedViaServer = true;
          showToast(`⚡ Direct message sent to ${member.name} via WhatsApp server gateway!`);
        } else {
          console.warn('Server gateway returned error status, falling back to WhatsApp:', res.status);
          openWhatsAppChat(member.phone, hydratedMessage, dispatchMode);
        }
      } catch (err) {
        console.warn('Server gateway unreachable, falling back to WhatsApp:', err);
        openWhatsAppChat(member.phone, hydratedMessage, dispatchMode);
      }
    } else {
      openWhatsAppChat(member.phone, hydratedMessage, dispatchMode);
    }

    const logEntry: AuditLogEntry = {
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      memberId: member.id,
      memberName: member.name,
      phone: member.phone,
      templateType,
      amount: member.amount,
      upiId: upiId.trim() || 'Not configured',
      message: hydratedMessage,
    };

    const updatedLogs = [logEntry, ...auditLogs];
    setAuditLogs(updatedLogs);
    trackSupabaseOp(upsertLogInSupabase(logEntry));
    if (!dispatchedViaServer) {
      showToast(
        templateType === 'festival_event'
          ? `Festival greeting logged for ${member.name}`
          : templateType === 'birthday'
          ? `Birthday wish logged for ${member.name}`
          : `WhatsApp dispatch logged for ${member.name}`
      );
    }
    writeToExcel(members, updatedLogs, upiId, templates);
  };

  // Test WhatsApp message dispatch helper
  const handleSendTestWhatsApp = (phone: string, text: string) => {
    openWhatsAppChat(phone, text, dispatchMode);
  };

  // Excel Linking Handlers
  const handleLinkCreateNew = async () => {
    if (!isFileSystemAccessSupported()) {
      showToast('File System Access API is not supported in this browser.');
      return;
    }

    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: DEFAULT_EXCEL_FILENAME,
        types: [
          {
            description: 'Excel Spreadsheet (*.xlsx)',
            accept: {
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [
                '.xlsx',
              ],
            },
          },
        ],
      });

      await storeLinkedFileHandle(handle);
      setExcelHandle(handle);
      setExcelFileName(handle.name);

      await writeToExcel(members, auditLogs, upiId, templates, handle, adminPin);
      showToast(`Created & Linked ${handle.name} (Live Sync Active)`);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('SaveFilePicker error:', err);
        showToast('Failed to create local Excel file.');
      }
    }
  };

  const handleLinkOpenExisting = async () => {
    if (!isFileSystemAccessSupported()) {
      showToast('File System Access API is not supported in this browser.');
      return;
    }

    try {
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Excel Spreadsheet (*.xlsx)',
            accept: {
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [
                '.xlsx',
                '.xls',
              ],
            },
          },
        ],
      });

      if (!handle) return;

      await storeLinkedFileHandle(handle);
      setExcelHandle(handle);
      setExcelFileName(handle.name);

      const parsed = await readWorkbookFromFileHandle(handle);
      if (parsed.members.length > 0) {
        setMembers(parsed.members);
      }
      if (parsed.auditLogs.length > 0) {
        setAuditLogs(parsed.auditLogs);
      }
      if (parsed.receipts && parsed.receipts.length > 0) {
        setReceipts(parsed.receipts);
      }
      if (parsed.settings?.upiId !== undefined) {
        setUpiId(parsed.settings.upiId);
      }
      if (parsed.settings?.adminPin) {
        setAdminPin(parsed.settings.adminPin);
      }
      if (parsed.settings?.templates) {
        setTemplates((prev) => ({ ...prev, ...parsed.settings?.templates }));
      }

      // Bulk-upsert linked Excel workbook records into Supabase if connected
      if (isSupabaseConfigured) {
        const nextUpi = parsed.settings?.upiId ?? upiId;
        const nextPin = parsed.settings?.adminPin ?? adminPin;
        const nextTemplates = parsed.settings?.templates
          ? { ...templates, ...parsed.settings.templates }
          : templates;
        void Promise.all([
          bulkUpsertMembersInSupabase(parsed.members),
          bulkUpsertReceiptsInSupabase(parsed.receipts || []),
          bulkUpsertLogsInSupabase(parsed.auditLogs),
          upsertStudioSettingsInSupabase({
            upiId: nextUpi,
            adminPin: nextPin,
            templates: nextTemplates,
          }),
        ]);
      }

      const now = new Date();
      const timeStr = now.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSyncedTime(`Synced at ${timeStr}`);
      showToast(
        `Linked ${handle.name} (${parsed.members.length} members loaded)`
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('OpenFilePicker error:', err);
        showToast('Failed to open local Excel file.');
      }
    }
  };

  const handleUnlinkExcel = async () => {
    await clearLinkedFileHandle();
    setExcelHandle(null);
    setExcelFileName(null);
    setLastSyncedTime(null);
    showToast('Excel file unlinked. Data remains safely in browser cache.');
  };

  const handleManualSync = async () => {
    if (!excelHandle) {
      showToast('Link an Excel file first to sync directly to disk.');
      return;
    }
    const success = await writeToExcel(members, auditLogs, upiId, templates, null, adminPin);
    if (success) {
      showToast(`Saved latest data to ${excelFileName || 'Excel file'}.`);
    }
  };

  const handleDownloadExcel = () => {
    downloadExcelFile(
      members,
      auditLogs,
      {
        gymName: 'R3 Fitness Studio',
        upiId,
        adminPin,
        templates,
      },
      DEFAULT_EXCEL_FILENAME,
      receipts
    );
    showToast('Downloaded R3_Fitness_Studio_Database.xlsx');
  };

  const handleImportExcelFile = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseExcelWorkbook(buffer);
      setMembers(parsed.members);
      setAuditLogs(parsed.auditLogs);
      if (parsed.receipts && parsed.receipts.length > 0) {
        setReceipts(parsed.receipts);
      }
      if (parsed.settings?.upiId !== undefined) {
        setUpiId(parsed.settings.upiId);
      }
      if (parsed.settings?.adminPin) {
        setAdminPin(parsed.settings.adminPin);
      }
      if (parsed.settings?.templates) {
        setTemplates((prev) => ({
          ...prev,
          ...parsed.settings?.templates,
        }));
      }

      const nextUpi = parsed.settings?.upiId ?? upiId;
      const nextPin = parsed.settings?.adminPin ?? adminPin;
      const nextTemplates = parsed.settings?.templates
        ? { ...templates, ...parsed.settings.templates }
        : templates;
      const nextReceipts =
        parsed.receipts && parsed.receipts.length > 0 ? parsed.receipts : receipts;

      // Bulk-upsert imported Excel members, receipts, logs & settings into Supabase
      let syncedToCloud = false;
      let importSyncError: string | undefined;
      if (isSupabaseConfigured) {
        const [mRes, rRes, lRes, sRes] = await Promise.all([
          bulkUpsertMembersInSupabase(parsed.members),
          bulkUpsertReceiptsInSupabase(parsed.receipts || []),
          bulkUpsertLogsInSupabase(parsed.auditLogs),
          upsertStudioSettingsInSupabase({
            upiId: nextUpi,
            adminPin: nextPin,
            templates: nextTemplates,
          }),
        ]);
        importSyncError = mRes.error || rRes.error || lRes.error || sRes.error;
        if (importSyncError) {
          setCloudStatus('sync_error');
          setCloudError(importSyncError);
        } else {
          setCloudStatus('cloud_live');
          setCloudError(null);
          syncedToCloud = true;
        }
      }

      if (excelHandle) {
        await writeToExcel(
          parsed.members,
          parsed.auditLogs,
          nextUpi,
          nextTemplates,
          null,
          nextPin,
          nextReceipts
        );
      }

      if (importSyncError) {
        showToast(
          `Imported locally, but Supabase sync failed: ${importSyncError}`,
          'error'
        );
      } else {
        showToast(
          syncedToCloud
            ? `Imported ${parsed.members.length} members & synced to Supabase Cloud`
            : `Imported ${parsed.members.length} members from ${file.name}`
        );
      }
    } catch (err) {
      console.error('Import error:', err);
      showToast('Failed to import Excel file. Check spreadsheet format.', 'error');
    }
  };

  const handleSaveAdminPin = (newPin: string) => {
    setAdminPin(newPin);
    showToast(
      cloudStatus === 'cloud_live'
        ? '6-digit Admin PIN updated & synced to Cloud + Excel!'
        : '6-digit Admin PIN updated & synced to Excel!'
    );
    trackSupabaseOp(
      upsertStudioSettingsInSupabase({
        upiId,
        adminPin: newPin,
        templates,
      })
    );
    writeToExcel(members, auditLogs, upiId, templates, null, newPin);
  };

  const todayDisplay = formatDisplayDate(toLocalIsoDate());

  return (
    <div className="relative min-h-screen bg-[#000000] text-white overflow-x-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <LuxuryAnimatedBackground />

      {/* Top Toast (Info, Success, or Sync Error with Diagnostic Actions) */}
      {toastMessage && (
        <div
          className={`fixed right-5 bottom-5 z-[9999] flex max-w-lg items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium text-white backdrop-blur-xl ${
            toastKind === 'error'
              ? 'border-red-500/70 bg-red-950/95 shadow-[0_12px_40px_rgba(239,68,68,0.45)]'
              : toastKind === 'success'
              ? 'border-emerald-400/70 bg-emerald-950/95 text-emerald-100 shadow-[0_12px_40px_rgba(16,185,129,0.45)]'
              : 'border-[#6D001A] bg-[#0D0D0D]/90 shadow-[0_12px_40px_rgba(109,0,26,0.5)]'
          }`}
        >
          {toastKind === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          ) : toastKind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF99AC]" />
          )}
          <span className="flex-1 leading-snug break-words">{toastMessage}</span>
          {toastAction && (
            <button
              type="button"
              onClick={() => {
                const actionCb = toastAction.onClick;
                setToastMessage(null);
                setToastAction(null);
                actionCb();
              }}
              className="ml-2 shrink-0 rounded-lg border border-red-400/60 bg-red-700/80 px-2.5 py-1 text-[11px] font-bold text-white transition-all hover:bg-red-600 active:scale-95 shadow-md"
            >
              {toastAction.label}
            </button>
          )}
        </div>
      )}

      <div className="relative z-10 mx-auto max-w-[1440px] px-3.5 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Command Header */}
        <header className="mb-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0D0D0D]/80 p-4 backdrop-blur-xl sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Brand Identity */}
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#8A0021] bg-[#0D0D0D] p-1 shadow-[0_0_24px_rgba(109,0,26,0.45)]">
                <img
                  src="/r3-logo.png"
                  alt="R3 Fitness Studio Logo"
                  className="h-full w-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                  <h1 className="font-display text-lg font-extrabold tracking-tight text-white sm:text-2xl truncate">
                    R3 FITNESS STUDIO
                  </h1>
                  <span className="font-mono-tabular shrink-0 rounded-full border border-[#6D001A] bg-[#6D001A]/30 px-2 sm:px-2.5 py-0.5 text-[9px] sm:text-[10px] font-semibold tracking-[0.14em] text-[#FF99AC] uppercase">
                    Fees &amp; Renewals
                  </span>
                  {/* Compact Cloud Sync Status Pill (Clickable diagnostic displaying exact error & retry action) */}
                  <button
                    type="button"
                    onClick={() => {
                      if (cloudStatus === 'sync_error') {
                        const errorDetail =
                          syncErrorMessage ||
                          cloudError ||
                          'Could not reach Supabase tables. Check table schema or RLS policies.';
                        showToast(`Supabase Sync Error: ${errorDetail}`, 'error', {
                          label: 'Retry Sync',
                          onClick: () => {
                            void syncFromCloudRef.current(true);
                          },
                        });
                        return;
                      }

                      if (cloudStatus === 'local_mode') {
                        if (!isSupabaseConfigured) {
                          showToast(
                            'Supabase not configured: Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env',
                            'error',
                            {
                              label: 'Retry Sync',
                              onClick: () => {
                                void syncFromCloudRef.current(true);
                              },
                            }
                          );
                        } else {
                          const detail =
                            syncErrorMessage ||
                            cloudError ||
                            (typeof navigator !== 'undefined' && !navigator.onLine
                              ? 'Browser is offline. Running in Local Mode.'
                              : 'Connecting to Supabase Cloud...');
                          showToast(`Local Mode: ${detail}`, 'info', {
                            label: 'Retry Sync',
                            onClick: () => {
                              void syncFromCloudRef.current(true);
                            },
                          });
                          void syncFromCloudRef.current(true);
                        }
                        return;
                      }

                      // Cloud Live status
                      showToast(
                        'Supabase Cloud Live — All members & receipts are synchronized. Click to refresh.',
                        'success',
                        {
                          label: 'Refresh',
                          onClick: () => {
                            void syncFromCloudRef.current(true);
                          },
                        }
                      );
                    }}
                    className={`font-mono-tabular inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide transition-all cursor-pointer ${
                      cloudStatus === 'cloud_live'
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)] hover:bg-emerald-500/25'
                        : cloudStatus === 'sync_error'
                        ? 'border-red-500/70 bg-red-500/25 text-red-200 shadow-[0_0_16px_rgba(239,68,68,0.45)] hover:bg-red-500/35 ring-1 ring-red-500/50'
                        : 'border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    }`}
                    title={
                      cloudStatus === 'cloud_live'
                        ? 'Connected to Supabase Realtime Cloud Sync (click to refresh)'
                        : cloudStatus === 'sync_error'
                        ? `Sync Error: ${syncErrorMessage || cloudError || 'Connection or RLS error'} (click for details & retry)`
                        : cloudError || 'Running in Local Mode (click to connect to Cloud)'
                    }
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        cloudStatus === 'cloud_live'
                          ? 'bg-emerald-400 shadow-[0_0_6px_#34d399] animate-pulse'
                          : cloudStatus === 'sync_error'
                          ? 'bg-red-400 shadow-[0_0_6px_#f87171] animate-pulse'
                          : 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'
                      }`}
                    />
                    <span>
                      {cloudStatus === 'cloud_live'
                        ? 'Cloud Live'
                        : cloudStatus === 'sync_error'
                        ? 'Sync Error'
                        : 'Local Mode'}
                    </span>
                  </button>
                </div>
                <p className="mt-0.5 text-xs text-[#A3A3A3] sm:text-sm">
                  Gym Fees &amp; Membership Renewal Dispatch &middot;{' '}
                  <span className="font-mono-tabular text-white/80">
                    {todayDisplay}
                  </span>
                </p>
              </div>
            </div>

            {/* Right: Primary Action Buttons */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
              {/* Install PWA Button (visible only when installable; hidden when running standalone or after installation) */}
              {!isStandalone && !isAppInstalled && deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="col-span-2 sm:col-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#8A0021] bg-[#6D001A]/50 px-3.5 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(109,0,26,0.4)] backdrop-blur-xl transition-all hover:border-[#FF99AC]/40 hover:bg-[#8A0021]"
                  title="Install R3 Fitness Studio on your device"
                >
                  <Download className="h-4 w-4 text-[#FF99AC]" />
                  <span>Install App</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsAuditDrawerOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#0D0D0D]/80 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xl transition-colors hover:border-white/25 hover:bg-[#141414]/85"
              >
                <History className="h-4 w-4 text-[#A3A3A3]" />
                <span>Audit Log</span>
                <span className="font-mono-tabular rounded-md border border-[#262626] bg-[#141414] px-1.5 py-0.5 text-[11px] text-[#A3A3A3]">
                  {auditLogs.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0D0D0D]/80 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-xl transition-colors hover:border-white/25 hover:bg-[#141414]/85"
                title="Settings: Change 6-Digit PIN & Gym Info"
              >
                <Sliders className="h-4 w-4 text-[#A3A3A3]" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsLocked(true);
                  showToast('Dashboard locked with 6-digit PIN');
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0D0D0D]/80 px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-xl transition-colors hover:border-[#6D001A] hover:bg-[#6D001A]/35 hover:text-[#FF99AC]"
                title="Lock Dashboard (Requires 6-Digit PIN)"
              >
                <Lock className="h-4 w-4 text-[#FF99AC]" />
                <span>Lock</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBulkQueueMode('today_expiries');
                  setBroadcastQueueMembers(expiringTodayMembers);
                  setIsBulkQueueOpen(true);
                }}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold backdrop-blur-xl transition-all ${
                  expiringTodayMembers.length > 0
                    ? 'border-[#6D001A] bg-[#6D001A]/45 text-white shadow-[0_0_20px_rgba(109,0,26,0.35)] hover:border-[#8A0021] hover:bg-[#8A0021]'
                    : 'border-white/10 bg-[#0D0D0D]/80 text-white hover:border-white/25 hover:bg-[#141414]/85'
                }`}
              >
                {expiringTodayMembers.length > 0 ? (
                  <ShieldAlert className="h-4 w-4 text-[#FF99AC]" />
                ) : (
                  <Layers className="h-4 w-4 text-[#A3A3A3]" />
                )}
                <span>Expiring Today</span>
                <span className="font-mono-tabular rounded-md bg-black/40 px-1.5 py-0.5 text-[11px] text-[#FF99AC]">
                  {expiringTodayMembers.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsQuickBillOpen(true)}
                className="col-span-2 sm:col-auto inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#8A0021] bg-[#6D001A]/45 px-3.5 py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(109,0,26,0.35)] backdrop-blur-xl transition-all hover:border-[#FF99AC]/50 hover:bg-[#8A0021]"
                title="Open Standalone Quick Bill & Receipt Generator"
              >
                <Receipt className="h-4 w-4 text-[#FF99AC]" />
                <span>Generate Bill</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="col-span-2 sm:col-auto inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-black transition-colors hover:bg-[#E5E5E5]"
              >
                <Plus className="h-4 w-4" />
                <span>Add New Member</span>
              </button>
            </div>
          </div>

          {/* Sub-strip: Excel Storage Control Group & WhatsApp Protocol Mode */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/10 pt-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#A3A3A3]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">Excel Storage:</span>
                <span className="text-[11px] sm:text-xs">
                  Primary persistent database
                </span>
              </div>

              <span className="text-white/20 hidden md:inline">&middot;</span>

              {/* Compact WhatsApp Launch Mode Pill Toggle */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-white">WhatsApp Mode:</span>
                <div className="inline-flex rounded-lg border border-[#262626] bg-[#0A0A0A] p-0.5 text-[11px] shadow-inner">
                  <button
                    type="button"
                    onClick={() => handleToggleDispatchMode('app')}
                    className={`rounded-md px-2 py-0.5 font-medium transition-all ${
                      dispatchMode === 'app'
                        ? 'bg-[#6D001A] text-white font-semibold shadow-[0_0_10px_rgba(109,0,26,0.6)]'
                        : 'text-[#A3A3A3] hover:text-white'
                    }`}
                    title="Launch native WhatsApp Desktop on PC or Mobile App via whatsapp:// protocol"
                  >
                    App Mode (whatsapp://)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleDispatchMode('web')}
                    className={`rounded-md px-2 py-0.5 font-medium transition-all ${
                      dispatchMode === 'web'
                        ? 'bg-[#6D001A] text-white font-semibold shadow-[0_0_10px_rgba(109,0,26,0.6)]'
                        : 'text-[#A3A3A3] hover:text-white'
                    }`}
                    title="Open in WhatsApp Web reusing a single tab (r3_whatsapp_single_tab)"
                  >
                    Web Mode (Single Tab)
                  </button>
                </div>
              </div>
            </div>

            <ExcelStorageBar
              isLinked={Boolean(excelHandle)}
              fileName={excelFileName}
              isSyncing={isSyncing}
              lastSyncedText={lastSyncedTime}
              onLinkCreateNew={handleLinkCreateNew}
              onLinkOpenExisting={handleLinkOpenExisting}
              onUnlink={handleUnlinkExcel}
              onManualSync={handleManualSync}
              onDownloadExcel={handleDownloadExcel}
              onImportExcelFile={handleImportExcelFile}
            />
          </div>
        </header>

        {/* Today's Birthdays Celebration Banner */}
        {birthdayMembers.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#8A0021] bg-[#6D001A]/30 p-4 backdrop-blur-xl shadow-[0_0_24px_rgba(109,0,26,0.35)]">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#8A0021] bg-[#6D001A] text-xl shadow-[0_0_14px_rgba(109,0,26,0.5)]">
                🎂
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-white">
                    Today&apos;s Birthdays ({birthdayMembers.length})
                  </h3>
                  <span className="rounded-full bg-[#6D001A] px-2 py-0.5 text-[10px] font-bold text-[#FF99AC]">
                    Celebration
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#A3A3A3]">
                  {birthdayMembers.map((m) => m.name).join(', ')} &mdash; send warm birthday wishes from R3 Fitness Studio.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setActiveFilter('birthday')}
                className="min-h-[44px] flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                Filter in Roster
              </button>
              <button
                type="button"
                onClick={() => {
                  if (birthdayMembers.length === 1) {
                    handleDispatchWhatsApp(birthdayMembers[0], 'birthday');
                  } else {
                    setBulkQueueMode('birthday');
                    setBroadcastQueueMembers(birthdayMembers);
                    setIsBulkQueueOpen(true);
                  }
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6D001A] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(109,0,26,0.5)] transition-all hover:bg-[#8A0021]"
              >
                <span>Send All Wishes</span>
              </button>
            </div>
          </div>
        )}

        {/* Today's Expiries Top Alert Banner */}
        {expiringTodayMembers.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#8A0021] bg-[#0D0D0D]/90 p-4 sm:p-5 shadow-[0_0_32px_rgba(109,0,26,0.45)] backdrop-blur-xl">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#8A0021] bg-[#6D001A] shadow-[0_0_16px_rgba(109,0,26,0.6)]">
                <AlertTriangle className="h-5 w-5 text-[#FF99AC]" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                    ⚠️ {expiringTodayMembers.length}{' '}
                    {expiringTodayMembers.length === 1 ? 'Member' : 'Members'}{' '}
                    Expiring Today &mdash; Immediate Renewal Follow-Up Recommended
                  </h3>
                  <span className="font-mono-tabular rounded-full border border-[#FF99AC] bg-[#6D001A] px-2 py-0.5 text-[10px] font-bold text-white shadow-[0_0_10px_rgba(109,0,26,0.5)]">
                    Action Due
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#A3A3A3]">
                  {expiringTodayMembers.map((m) => m.name).join(', ')} &middot; Valid memberships lapse tonight at midnight.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('expiring_today');
                  const tableElem = document.querySelector('table');
                  tableElem?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }}
                className="min-h-[44px] flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xl transition-all hover:border-white/40 hover:bg-white/20"
              >
                View Today&apos;s List
              </button>

              <button
                type="button"
                onClick={() => {
                  setBulkQueueMode('today_expiries');
                  setBroadcastQueueMembers(expiringTodayMembers);
                  setIsBulkQueueOpen(true);
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#8A0021] bg-[#6D001A] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(109,0,26,0.55)] transition-all hover:bg-[#8A0021]"
              >
                <MessageSquareShare className="h-4 w-4 text-[#FF99AC]" />
                <span>Send to All ({expiringTodayMembers.length})</span>
              </button>
            </div>
          </div>
        )}

        {/* 4-Card Executive KPI Summary Strip */}
        <KpiStrip
          totalCount={statusCounts.all}
          activeCount={statusCounts.active}
          expiringCount={statusCounts.expiring}
          expiredCount={statusCounts.expired}
          activeFilter={activeFilter}
          onSelectFilter={setActiveFilter}
        />

        {/* Primary Workspace Grid */}
        <main className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <MemberTable
              members={filteredMembers}
              totalCounts={{
                all: statusCounts.all,
                memberActive: statusCounts.memberActive,
                memberInactive: statusCounts.memberInactive,
                expiringToday: statusCounts.expiringToday,
                expiring: statusCounts.expiring,
                expired: statusCounts.expired,
                active: statusCounts.active,
                dues: statusCounts.dues,
                birthday: statusCounts.birthday,
                male: statusCounts.male,
                female: statusCounts.female,
              }}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              activeFilter={activeFilter}
              onSelectFilter={setActiveFilter}
              onToggleMemberStatus={handleToggleMemberStatus}
              onQuickWhatsApp={(member) => handleDispatchWhatsApp(member)}
              onSendBirthdayWish={(member) =>
                handleDispatchWhatsApp(member, 'birthday')
              }
              onSendFestivalWish={(member) =>
                handleDispatchWhatsApp(member, 'festival_event')
              }
              onOpenRenew={(member) => setRenewTarget(member)}
              onViewReceipt={handleViewMemberReceipt}
              selectedPreviewMemberId={selectedPreviewId}
              onSelectPreviewMember={(id) => setSelectedPreviewId(id)}
              onOpenAddMember={() => setIsAddModalOpen(true)}
              onEditMember={(member) => setEditTarget(member)}
              onDeleteMember={handleDeleteMember}
            />
          </div>

          <div className="xl:col-span-4">
            <WhatsAppHub
              templates={templates}
              onUpdateTemplate={(type, value) => {
                const nextTemplates = { ...templates, [type]: value };
                setTemplates(nextTemplates);
                trackSupabaseOp(
                  upsertStudioSettingsInSupabase({
                    upiId,
                    adminPin,
                    templates: nextTemplates,
                  })
                );
                writeToExcel(members, auditLogs, upiId, nextTemplates);
              }}
              onResetTemplates={() => {
                setTemplates(DEFAULT_TEMPLATES);
                trackSupabaseOp(
                  upsertStudioSettingsInSupabase({
                    upiId,
                    adminPin,
                    templates: DEFAULT_TEMPLATES,
                  })
                );
                writeToExcel(members, auditLogs, upiId, DEFAULT_TEMPLATES);
                showToast('Restored default WhatsApp templates & synced');
              }}
              upiId={upiId}
              onUpdateUpiId={(newUpi) => {
                setUpiId(newUpi);
                trackSupabaseOp(
                  upsertStudioSettingsInSupabase({
                    upiId: newUpi,
                    adminPin,
                    templates,
                  })
                );
                writeToExcel(members, auditLogs, newUpi, templates);
              }}
              members={enrichedMembers}
              selectedMemberId={selectedPreviewId}
              onSelectMemberId={setSelectedPreviewId}
              onDispatchMember={(member, templateType) =>
                handleDispatchWhatsApp(member, templateType)
              }
              onOpenBroadcastQueue={(targetMembers) => {
                setBulkQueueMode('festival_broadcast');
                setBroadcastQueueMembers(targetMembers);
                setIsBulkQueueOpen(true);
              }}
              connection={whatsAppConn}
              onOpenConnectModal={() => setIsConnectModalOpen(true)}
              dispatchMode={dispatchMode}
              onToggleDispatchMode={handleToggleDispatchMode}
            />
          </div>
        </main>
      </div>

      {/* Modals & Drawers */}
      <AddMemberModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddMember={handleAddMember}
      />

      <EditMemberModal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        member={editTarget}
        onSaveMember={handleSaveEditedMember}
      />

      <RenewModal
        member={renewTarget}
        onClose={() => setRenewTarget(null)}
        onConfirmRenew={handleConfirmRenew}
      />

      <PaymentReceiptModal
        receipt={activeReceipt}
        onClose={() => setActiveReceipt(null)}
        onSaveReceipt={handleSaveReceipt}
        onSendWhatsApp={handleSendReceiptWhatsApp}
        onSendEmail={handleSendReceiptEmail}
        onToast={showToast}
      />

      <QuickBillModal
        isOpen={isQuickBillOpen}
        onClose={() => setIsQuickBillOpen(false)}
        members={enrichedMembers}
        existingReceipts={receipts}
        onSaveBill={handleSaveQuickBill}
        onSendWhatsApp={handleSendQuickBillWhatsApp}
        onSendEmail={handleSendQuickBillEmail}
        onToast={showToast}
      />

      <BulkQueueModal
        isOpen={isBulkQueueOpen}
        onClose={() => setIsBulkQueueOpen(false)}
        queueMembers={
          bulkQueueMode === 'urgent_reminders'
            ? urgentMembers
            : broadcastQueueMembers
        }
        mode={
          bulkQueueMode === 'festival_broadcast' || bulkQueueMode === 'birthday'
            ? 'festival_broadcast'
            : 'urgent_reminders'
        }
        defaultTemplateType={
          bulkQueueMode === 'birthday'
            ? 'birthday'
            : bulkQueueMode === 'festival_broadcast'
            ? 'festival_event'
            : 'pre_expiry'
        }
        customTitle={
          bulkQueueMode === 'today_expiries'
            ? "Today's Expiries Dispatch Queue"
            : bulkQueueMode === 'festival_broadcast'
            ? 'Festivals & Events Broadcast Queue'
            : bulkQueueMode === 'birthday'
            ? "Today's Birthday Wishes Dispatch Queue"
            : undefined
        }
        customSubtitle={
          bulkQueueMode === 'today_expiries'
            ? 'Immediate WhatsApp renewal notices for members expiring today'
            : bulkQueueMode === 'festival_broadcast'
            ? '1-click personalized WhatsApp festival greetings'
            : bulkQueueMode === 'birthday'
            ? 'Warm personalized birthday celebration wishes'
            : undefined
        }
        templates={templates}
        upiId={upiId}
        onDispatchMember={(member, templateType) =>
          handleDispatchWhatsApp(member, templateType)
        }
        connection={whatsAppConn}
      />

      <ConnectWhatsAppModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        connection={whatsAppConn}
        onUpdateConnection={(next) => {
          setWhatsAppConn(next);
          showToast(
            next.isConnected
              ? 'WhatsApp connected & linked successfully!'
              : 'WhatsApp disconnected.'
          );
        }}
        onSendTestMessage={handleSendTestWhatsApp}
      />

      <AuditLogDrawer
        isOpen={isAuditDrawerOpen}
        onClose={() => setIsAuditDrawerOpen(false)}
        logs={auditLogs}
        onClearLogs={() => {
          setAuditLogs([]);
          showToast('Cleared sent reminder audit log');
          trackSupabaseOp(clearLogsInSupabase());
          writeToExcel(members, [], upiId, templates, null, adminPin);
        }}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        adminPin={adminPin}
        onSaveAdminPin={handleSaveAdminPin}
        upiId={upiId}
        onSaveUpiId={(newUpi) => {
          setUpiId(newUpi);
          showToast(
            cloudStatus === 'cloud_live'
              ? 'Studio UPI ID updated & synced to Cloud + Excel!'
              : 'Studio UPI ID updated & synced to Excel!'
          );
          trackSupabaseOp(
            upsertStudioSettingsInSupabase({
              upiId: newUpi,
              adminPin,
              templates,
            })
          );
          writeToExcel(members, auditLogs, newUpi, templates, null, adminPin);
        }}
        onLockApp={() => setIsLocked(true)}
        dispatchMode={dispatchMode}
        onToggleDispatchMode={handleToggleDispatchMode}
      />

      {/* Staff & Owner 6-Digit PIN Lock Screen */}
      {isLocked && (
        <LockScreen
          activePin={adminPin}
          onUnlock={() => {
            setIsLocked(false);
            showToast('Welcome to R3 Fitness Studio Dashboard');
          }}
        />
      )}
    </div>
  );
}

export default App;
