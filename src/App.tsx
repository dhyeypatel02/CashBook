import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { AlertCircle, BookOpen, Loader2 } from 'lucide-react';
import { auth } from './lib/firebase';
import {
  createLedgerEntry,
  deleteLedgerEntry,
  ensureUserProfile,
  getGeneralSettings,
  markEntrySettled,
  recordOpeningBalances,
  saveGeneralSettings,
  subscribeToEntries,
  updateLedgerEntry,
} from './lib/ledgerService';
import {
  formatDisplayDate,
  formatINR,
  getCurrentMonthPrefix,
  getTodayISO,
} from './lib/parser';
import { useTheme, type ThemeMode } from './hooks/useTheme';
import type {
  DateFilterPreset,
  GeneralSettings,
  LedgerEntry,
  LedgerEntryInput,
  LedgerEntryWithBalance,
  ModeFilter,
  UserProfile,
} from './types/ledger';
import { AuthGate } from './components/AuthGate';
import { DaybookTable } from './components/DaybookTable';
import { EditEntryModal } from './components/EditEntryModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OpeningBalanceBanner } from './components/OpeningBalanceBanner';
import { QuickEntryBar } from './components/QuickEntryBar';
import { RightControlPanels } from './components/RightControlPanels';
import { SummaryStrip } from './components/SummaryStrip';
import { ToastBanner, type ToastNotice } from './components/ToastBanner';
import { TopBar } from './components/TopBar';

function compareChronologicalAsc(a: LedgerEntry, b: LedgerEntry): number {
  const keyA = `${a.date}T${a.time}`;
  const keyB = `${b.date}T${b.time}`;
  if (keyA !== keyB) return keyA.localeCompare(keyB);
  const tsA = a.createdAt?.toMillis?.() ?? 0;
  const tsB = b.createdAt?.toMillis?.() ?? 0;
  if (tsA !== tsB) return tsA - tsB;
  return a.id.localeCompare(b.id);
}

function CashbookWorkspace({
  user,
  initialProfile,
  theme,
  onToggleTheme,
}: {
  user: User;
  initialProfile: UserProfile | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
}) {
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile);
  const [settings, setSettings] = useState<GeneralSettings | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // Filters
  const [dateFilter, setDateFilter] = useState<DateFilterPreset>('all');
  const [customDate, setCustomDate] = useState<string>(getTodayISO());
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [mobileTab, setMobileTab] = useState<'daybook' | 'udhaar' | 'eod'>('daybook');

  // Edit modal & live feedback
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const uid = user.uid;

  const showToast = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'neutral') => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: Date.now(), message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 2800);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  // Hydrate profile + settings & attach live entries listener
  useEffect(() => {
    let active = true;
    let unsubscribeEntries: (() => void) | null = null;

    const bootstrap = async (): Promise<void> => {
      setLoadingData(true);
      setWorkspaceError(null);
      try {
        const userProf =
          initialProfile && initialProfile.uid === uid
            ? initialProfile
            : await ensureUserProfile(user);
        if (!active) return;
        setProfile(userProf);

        const userSettings = await getGeneralSettings(uid);
        if (!active) return;
        setSettings(userSettings);

        unsubscribeEntries = subscribeToEntries(
          uid,
          (rows) => {
            if (!active) return;
            setEntries(rows);
            setLoadingData(false);
          },
          (err) => {
            if (!active) return;
            setWorkspaceError(err.message);
            setLoadingData(false);
          }
        );
      } catch (err) {
        if (!active) return;
        setWorkspaceError(err instanceof Error ? err.message : 'Unable to load business ledger.');
        setLoadingData(false);
      }
    };

    void bootstrap();

    return () => {
      active = false;
      if (unsubscribeEntries) unsubscribeEntries();
    };
  }, [uid, user, initialProfile]);

  // Compute true chronological running balances across all entries, then reverse for newest-first display
  const entriesWithRunningBalance = useMemo<LedgerEntryWithBalance[]>(() => {
    const asc = [...entries].sort(compareChronologicalAsc);
    let balance = 0;
    const withBal: LedgerEntryWithBalance[] = asc.map((entry) => {
      balance += entry.type === 'cash_in' ? entry.amount : -entry.amount;
      return {
        ...entry,
        runningBalance: Math.round(balance * 100) / 100,
      };
    });
    return withBal.reverse();
  }, [entries]);

  // Live physical cash drawer & bank/UPI balances (all-time true balances)
  const { liveCashDrawerBalance, liveBankUpiBalance } = useMemo(() => {
    let cashBal = 0;
    let bankBal = 0;
    for (const entry of entries) {
      const signed = entry.type === 'cash_in' ? entry.amount : -entry.amount;
      if (entry.paymentMode === 'Cash Drawer') {
        cashBal += signed;
      } else {
        bankBal += signed;
      }
    }
    return {
      liveCashDrawerBalance: Math.round(cashBal * 100) / 100,
      liveBankUpiBalance: Math.round(bankBal * 100) / 100,
    };
  }, [entries]);

  // Period-filtered entries
  const todayISO = getTodayISO();
  const monthPrefix = getCurrentMonthPrefix();

  const periodEntries = useMemo(() => {
    return entriesWithRunningBalance.filter((entry) => {
      if (dateFilter === 'today') return entry.date === todayISO;
      if (dateFilter === 'month') return entry.date.startsWith(monthPrefix);
      if (dateFilter === 'custom') return entry.date === customDate;
      return true;
    });
  }, [entriesWithRunningBalance, dateFilter, customDate, todayISO, monthPrefix]);

  const periodLabel = useMemo(() => {
    if (dateFilter === 'today') return 'Today';
    if (dateFilter === 'month') return 'This Month';
    if (dateFilter === 'custom') return formatDisplayDate(customDate);
    return 'All Time';
  }, [dateFilter, customDate]);

  const { periodCashIn, periodCashOut, periodNetBalance } = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    for (const entry of periodEntries) {
      if (entry.type === 'cash_in') totalIn += entry.amount;
      else totalOut += entry.amount;
    }
    return {
      periodCashIn: Math.round(totalIn * 100) / 100,
      periodCashOut: Math.round(totalOut * 100) / 100,
      periodNetBalance: Math.round((totalIn - totalOut) * 100) / 100,
    };
  }, [periodEntries]);

  const pendingUdhaarCount = useMemo(
    () => entries.filter((e) => e.paymentStatus !== 'settled').length,
    [entries]
  );

  // Daybook visible entries (period + mode/gst + search)
  const filteredDaybookEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodEntries.filter((entry) => {
      if (modeFilter === 'Cash Drawer' && entry.paymentMode !== 'Cash Drawer') return false;
      if (modeFilter === 'Bank / UPI' && entry.paymentMode !== 'Bank / UPI') return false;
      if (modeFilter === 'gst' && !entry.hasGstBill) return false;
      if (q) {
        const haystack = `${entry.particulars} ${entry.partyName} ${entry.category} ${entry.note}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [periodEntries, modeFilter, searchQuery]);

  const handleSignOut = async (): Promise<void> => {
    setSigningOut(true);
    try {
      await signOut(auth);
    } finally {
      setSigningOut(false);
    }
  };

  const handleRecordEntry = useCallback(
    async (input: LedgerEntryInput) => {
      const createdId = await createLedgerEntry(uid, input);
      setRecentlyAddedId(createdId);
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = window.setTimeout(() => {
        setRecentlyAddedId(null);
      }, 1500);
      showToast(
        `Recorded ${input.type === 'cash_in' ? '+' : '-'}${formatINR(input.amount)} · ${input.paymentMode}`,
        input.type === 'cash_in' ? 'positive' : 'negative'
      );
    },
    [uid, showToast]
  );

  const handleUpdateEntry = useCallback(
    async (entryId: string, updated: LedgerEntryInput) => {
      await updateLedgerEntry(uid, entryId, updated);
      showToast(`Updated entry · ${formatINR(updated.amount)}`, 'neutral');
    },
    [uid, showToast]
  );

  const handleDeleteEntry = useCallback(
    async (entryId: string) => {
      await deleteLedgerEntry(uid, entryId);
      showToast('Entry removed from daybook', 'neutral');
    },
    [uid, showToast]
  );

  const handleMarkSettled = useCallback(
    async (entryId: string) => {
      await markEntrySettled(uid, entryId);
      showToast('Udhaar marked as settled', 'positive');
    },
    [uid, showToast]
  );

  const handleSaveOpening = useCallback(
    async (cashAmount: number, bankAmount: number) => {
      await recordOpeningBalances(uid, cashAmount, bankAmount);
      setSettings((prev) => ({
        ownerId: uid,
        openingBalanceSet: true,
        lastEodCount: prev?.lastEodCount ?? 0,
        lastEodDate: prev?.lastEodDate ?? '',
      }));
      showToast('Opening balances recorded', 'positive');
    },
    [uid, showToast]
  );

  const handleDismissOpening = useCallback(async () => {
    await saveGeneralSettings(uid, { openingBalanceSet: true });
    setSettings((prev) => ({
      ownerId: uid,
      openingBalanceSet: true,
      lastEodCount: prev?.lastEodCount ?? 0,
      lastEodDate: prev?.lastEodDate ?? '',
    }));
  }, [uid]);

  const handleSaveEodTally = useCallback(
    async (countedAmount: number, dateISO: string) => {
      await saveGeneralSettings(uid, {
        lastEodCount: countedAmount,
        lastEodDate: dateISO,
      });
      setSettings((prev) => ({
        ownerId: uid,
        openingBalanceSet: prev?.openingBalanceSet ?? true,
        lastEodCount: countedAmount,
        lastEodDate: dateISO,
      }));
      showToast(`EOD Tally saved · ${formatINR(countedAmount)}`, 'positive');
    },
    [uid, showToast]
  );

  const showOpeningShortcut =
    !loadingData && entries.length === 0 && settings !== null && !settings.openingBalanceSet;

  return (
    <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#121210] text-[#18181B] dark:text-[#F4F3EE] flex flex-col transition-colors duration-200">
      <TopBar
        profile={profile}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onSignOut={handleSignOut}
        signingOut={signingOut}
      />

      <main className="flex-1 w-full max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5">
        {workspaceError && (
          <div
            role="alert"
            className="bg-[#FEF2F2] dark:bg-[#2B1617] border border-[#FECACA] dark:border-[#5C2325] p-4 flex items-start gap-2.5 text-sm text-[#B91C1C] dark:text-[#F87171]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Ledger sync error</p>
              <p className="text-xs font-mono mt-0.5 break-all">{workspaceError}</p>
            </div>
          </div>
        )}

        {/* Top 4-Column Hairline Ledger Summary Strip (2x2 on mobile) */}
        <SummaryStrip
          periodLabel={periodLabel}
          periodNetBalance={periodNetBalance}
          periodCashIn={periodCashIn}
          periodCashOut={periodCashOut}
          liveCashDrawerBalance={liveCashDrawerBalance}
          liveBankUpiBalance={liveBankUpiBalance}
          loading={loadingData}
        />

        {/* Brand-New Account Opening Balance Shortcut */}
        <AnimatePresence>
          {showOpeningShortcut && (
            <OpeningBalanceBanner
              businessName={profile?.name || 'Your Business'}
              onSaveOpening={handleSaveOpening}
              onDismiss={handleDismissOpening}
            />
          )}
        </AnimatePresence>

        {/* Fast Single-Line Business Entry Bar */}
        <QuickEntryBar onRecordEntry={handleRecordEntry} inputRef={quickInputRef} />

        {/* Mobile Section Switcher (Thumb-friendly navigation on phones & tablets) */}
        <div
          className="lg:hidden grid grid-cols-3 border border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#1A1A18] p-1 relative"
          role="tablist"
          aria-label="Mobile cashbook views"
        >
          {(
            [
              { id: 'daybook', label: 'Daybook' },
              {
                id: 'udhaar',
                label: pendingUdhaarCount > 0 ? `Udhaar (${pendingUdhaarCount})` : 'Udhaar',
              },
              { id: 'eod', label: 'EOD & Stats' },
            ] as const
          ).map((tab) => {
            const active = mobileTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileTab(tab.id)}
                className={`relative min-h-[40px] px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer z-10 ${
                  active
                    ? 'text-[#18181B] dark:text-[#F4F3EE] font-semibold'
                    : 'text-[#71717A] dark:text-[#A1A19A]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-section-indicator"
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute inset-0 bg-[#F7F6F2] dark:bg-[#22221E] border border-[#E2E0D8] dark:border-[#35342E] -z-10"
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Two-Column Ledger Layout on Desktop; Active Tab View on Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className={`lg:col-span-8 ${mobileTab === 'daybook' ? 'block' : 'hidden lg:block'}`}>
            <DaybookTable
              entries={filteredDaybookEntries}
              totalEntriesCount={entries.length}
              loading={loadingData}
              recentlyAddedId={recentlyAddedId}
              dateFilter={dateFilter}
              customDate={customDate}
              searchQuery={searchQuery}
              modeFilter={modeFilter}
              onDateFilterChange={setDateFilter}
              onCustomDateChange={setCustomDate}
              onSearchChange={setSearchQuery}
              onModeFilterChange={setModeFilter}
              onEditEntry={setEditingEntry}
              onDeleteEntry={handleDeleteEntry}
              onFocusQuickEntry={() => quickInputRef.current?.focus()}
            />
          </div>

          {/* Desktop Right Control Panels (Always all 3 panels) */}
          <div className="hidden lg:block lg:col-span-4">
            <RightControlPanels
              allEntries={entries}
              periodEntries={periodEntries}
              periodLabel={periodLabel}
              expectedCashInDrawer={liveCashDrawerBalance}
              settings={settings}
              onMarkSettled={handleMarkSettled}
              onSaveEodTally={handleSaveEodTally}
              visiblePanels="all"
            />
          </div>

          {/* Mobile Selected Control Panel */}
          {mobileTab !== 'daybook' && (
            <div className="lg:hidden">
              <RightControlPanels
                allEntries={entries}
                periodEntries={periodEntries}
                periodLabel={periodLabel}
                expectedCashInDrawer={liveCashDrawerBalance}
                settings={settings}
                onMarkSettled={handleMarkSettled}
                onSaveEodTally={handleSaveEodTally}
                visiblePanels={mobileTab}
              />
            </div>
          )}
        </div>
      </main>

      <EditEntryModal
        entry={editingEntry}
        onClose={() => setEditingEntry(null)}
        onSave={handleUpdateEntry}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [signupInProgress, setSignupInProgress] = useState(false);
  const [freshProfile, setFreshProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (!user) {
        setFreshProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        {!authReady ? (
          <div className="min-h-screen bg-[#F7F6F2] dark:bg-[#121210] flex flex-col items-center justify-center p-6 transition-colors duration-200">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 bg-[#18181B] dark:bg-[#F4F3EE] text-[#F7F6F2] dark:text-[#121210] flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
              <span className="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EE]">
                CashBook
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#71717A] dark:text-[#A1A19A]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Opening cashbook...</span>
            </div>
          </div>
        ) : currentUser && !signupInProgress ? (
          <CashbookWorkspace
            user={currentUser}
            initialProfile={freshProfile}
            theme={theme}
            onToggleTheme={toggleTheme}
          />
        ) : (
          <AuthGate
            theme={theme}
            onToggleTheme={toggleTheme}
            onSignupStart={() => setSignupInProgress(true)}
            onSignupSuccess={(createdProfile) => {
              setFreshProfile(createdProfile);
              setSignupInProgress(false);
            }}
            onSignupError={() => setSignupInProgress(false)}
          />
        )}
      </ErrorBoundary>
    </MotionConfig>
  );
}
