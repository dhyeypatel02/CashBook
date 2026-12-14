import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Loader2 } from 'lucide-react';
import type { EntryCategory, GeneralSettings, LedgerEntry } from '../types/ledger';
import { formatDisplayDate, formatINR, getTodayISO } from '../lib/parser';

interface RightControlPanelsProps {
  allEntries: LedgerEntry[];
  periodEntries: LedgerEntry[];
  periodLabel: string;
  expectedCashInDrawer: number;
  settings: GeneralSettings | null;
  onMarkSettled: (entryId: string) => Promise<void>;
  onSaveEodTally: (countedAmount: number, dateISO: string) => Promise<void>;
  visiblePanels?: 'all' | 'udhaar' | 'eod';
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const RightControlPanels: React.FC<RightControlPanelsProps> = ({
  allEntries,
  periodEntries,
  periodLabel,
  expectedCashInDrawer,
  settings,
  onMarkSettled,
  onSaveEodTally,
  visiblePanels = 'all',
}) => {
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [actualCashInput, setActualCashInput] = useState('');
  const [savingTally, setSavingTally] = useState(false);
  const [tallySavedNote, setTallySavedNote] = useState<string | null>(null);

  // Pre-populate EOD input if saved for today
  useEffect(() => {
    if (settings && settings.lastEodDate === getTodayISO() && settings.lastEodCount > 0) {
      setActualCashInput(String(settings.lastEodCount));
    }
  }, [settings]);

  // Panel 1: Pending Udhaar entries (across all entries so no dues are missed!)
  const pendingEntries = useMemo(
    () =>
      allEntries
        .filter((e) => e.paymentStatus === 'pending_receive' || e.paymentStatus === 'pending_pay')
        .sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`)),
    [allEntries]
  );

  const totalToCollect = useMemo(
    () =>
      pendingEntries
        .filter((e) => e.paymentStatus === 'pending_receive')
        .reduce((acc, e) => acc + e.amount, 0),
    [pendingEntries]
  );

  const totalToPay = useMemo(
    () =>
      pendingEntries
        .filter((e) => e.paymentStatus === 'pending_pay')
        .reduce((acc, e) => acc + e.amount, 0),
    [pendingEntries]
  );

  // Panel 2: EOD Cash Tally computation
  const hasActualInput = actualCashInput.trim() !== '';
  const parsedActual = hasActualInput ? Number(actualCashInput.replace(/,/g, '')) : null;
  const isValidActual = parsedActual !== null && Number.isFinite(parsedActual) && parsedActual >= 0;
  const tallyDiff =
    isValidActual && parsedActual !== null
      ? Math.round((parsedActual - expectedCashInDrawer) * 100) / 100
      : null;

  // Panel 3: Top Expense Categories for selected period
  const expenseBreakdown = useMemo(() => {
    const totals = new Map<EntryCategory, number>();
    let grandTotal = 0;

    for (const entry of periodEntries) {
      if (entry.type === 'cash_out') {
        grandTotal += entry.amount;
        totals.set(entry.category, (totals.get(entry.category) || 0) + entry.amount);
      }
    }

    return {
      grandTotal,
      rows: Array.from(totals.entries())
        .map(([category, amount]) => ({
          category,
          amount,
          percent: grandTotal > 0 ? Math.round((amount / grandTotal) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount),
    };
  }, [periodEntries]);

  const handleSettle = async (entryId: string): Promise<void> => {
    setSettlingId(entryId);
    try {
      await onMarkSettled(entryId);
    } finally {
      setSettlingId(null);
    }
  };

  const handleSaveTally = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!isValidActual || parsedActual === null) return;
    setSavingTally(true);
    setTallySavedNote(null);
    try {
      await onSaveEodTally(parsedActual, getTodayISO());
      setTallySavedNote('Tally recorded for today.');
    } finally {
      setSavingTally(false);
    }
  };

  return (
    <motion.aside
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: 0.09, ease: EASE_OUT }}
      aria-label="Business control panels"
      className="space-y-5"
    >
      {/* Panel 1: Party Udhaar & Pending Tracker */}
      {(visiblePanels === 'all' || visiblePanels === 'udhaar') && (
      <section className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] transition-colors duration-200">
        <div className="px-5 py-4 border-b border-[#E2E0D8] dark:border-[#2C2B27] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EE]">
              Party Udhaar &amp; Pending Tracker
            </h2>
            <p className="text-xs text-[#71717A] dark:text-[#A1A19A] mt-0.5">
              Unsettled customer credits &amp; supplier payables
            </p>
          </div>
          {pendingEntries.length > 0 && (
            <span className="text-xs font-mono font-semibold px-2 py-0.5 bg-[#FFFBEB] dark:bg-[#292011] border border-[#FDE68A] dark:border-[#574018] text-[#B45309] dark:text-[#FBBF24]">
              {pendingEntries.length} open
            </span>
          )}
        </div>

        {/* Collect vs Pay Totals Bar */}
        <div className="grid grid-cols-2 divide-x divide-[#E2E0D8] dark:divide-[#2C2B27] border-b border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2]/60 dark:bg-[#151513]">
          <div className="px-4 py-3">
            <span className="block text-[11px] text-[#71717A] dark:text-[#A1A19A]">To Collect</span>
            <span className="text-sm font-semibold ledger-num text-[#15803D] dark:text-[#4ADE80]">
              {formatINR(totalToCollect)}
            </span>
          </div>
          <div className="px-4 py-3">
            <span className="block text-[11px] text-[#71717A] dark:text-[#A1A19A]">To Pay</span>
            <span className="text-sm font-semibold ledger-num text-[#B45309] dark:text-[#FBBF24]">
              {formatINR(totalToPay)}
            </span>
          </div>
        </div>

        {/* Pending List */}
        {pendingEntries.length === 0 ? (
          <div className="px-5 py-6 text-xs text-[#71717A] dark:text-[#A1A19A]">
            No pending udhaar or unpaid vendor bills right now. Tag an entry with{' '}
            <span className="font-mono text-[#18181B] dark:text-[#F4F3EE]">udhaar</span> or{' '}
            <span className="font-mono text-[#18181B] dark:text-[#F4F3EE]">pending</span> to track
            it here.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E0D8] dark:divide-[#2C2B27] max-h-[300px] overflow-y-auto">
            <AnimatePresence initial={false}>
              {pendingEntries.map((entry) => {
                const isReceive = entry.paymentStatus === 'pending_receive';
                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 14 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-[#18181B] dark:text-[#F4F3EE] truncate">
                          {entry.partyName || entry.particulars}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#71717A] dark:text-[#A1A19A] mt-0.5">
                        <span
                          className={`font-medium ${
                            isReceive
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B45309] dark:text-[#FBBF24]'
                          }`}
                        >
                          {isReceive ? 'Collect' : 'Pay'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[130px]">{entry.particulars}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px]">
                          {formatDisplayDate(entry.date)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className="text-sm font-semibold ledger-num text-[#18181B] dark:text-[#F4F3EE]">
                        {formatINR(entry.amount)}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        disabled={settlingId === entry.id}
                        onClick={() => handleSettle(entry.id)}
                        className="px-2.5 py-1 text-[11px] font-medium bg-[#FFFBEB] dark:bg-[#292011] border border-[#FDE68A] dark:border-[#574018] text-[#B45309] dark:text-[#FBBF24] hover:bg-[#FEF3C7] dark:hover:bg-[#3A2C16] disabled:opacity-60 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        {settlingId === entry.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Check className="w-3 h-3" />
                        )}
                        Mark Settled
                      </motion.button>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>
      )}

      {/* Panel 2: End-of-Day (EOD) Cash Drawer Tally */}
      {(visiblePanels === 'all' || visiblePanels === 'eod') && (
      <section className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] transition-colors duration-200">
        <div className="px-5 py-4 border-b border-[#E2E0D8] dark:border-[#2C2B27]">
          <h2 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EE]">
            End-of-Day (EOD) Cash Drawer Tally
          </h2>
          <p className="text-xs text-[#71717A] dark:text-[#A1A19A] mt-0.5">
            Verify physical notes in drawer against ledger balance
          </p>
        </div>

        <form onSubmit={handleSaveTally} className="p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[#E2E0D8] dark:border-[#2C2B27]">
            <span className="text-xs font-medium text-[#71717A] dark:text-[#A1A19A]">
              Expected Cash in Drawer
            </span>
            <span className="text-lg font-semibold ledger-num text-[#18181B] dark:text-[#F4F3EE]">
              {formatINR(expectedCashInDrawer)}
            </span>
          </div>

          <div>
            <label
              htmlFor="eod-actual-cash"
              className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1.5"
            >
              Actual Cash Counted (₹)
            </label>
            <div className="flex gap-2">
              <input
                id="eod-actual-cash"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={actualCashInput}
                onChange={(e) => {
                  setActualCashInput(e.target.value);
                  setTallySavedNote(null);
                }}
                placeholder="Count cash & enter amount"
                className="flex-1 h-10 px-3 text-[16px] sm:text-sm ledger-num bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                disabled={!isValidActual || savingTally}
                className="h-10 px-3.5 text-xs font-medium bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] hover:bg-[#27272A] dark:hover:bg-[#E4E2DA] disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
              >
                {savingTally ? '...' : 'Save Tally'}
              </motion.button>
            </div>
          </div>

          {/* Animated Live Variance Banner */}
          <AnimatePresence initial={false}>
            {tallyDiff !== null && (
              <motion.div
                key={tallyDiff === 0 ? 'matched' : tallyDiff < 0 ? 'short' : 'excess'}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                role="status"
                className={`px-3.5 py-2.5 border text-xs font-medium flex items-center justify-between gap-2 ${
                  tallyDiff === 0
                    ? 'bg-[#F0FDF4] dark:bg-[#14261B] border-[#BBF7D0] dark:border-[#1E462C] text-[#15803D] dark:text-[#4ADE80]'
                    : tallyDiff < 0
                      ? 'bg-[#FEF2F2] dark:bg-[#2B1617] border-[#FECACA] dark:border-[#5C2325] text-[#B91C1C] dark:text-[#F87171]'
                      : 'bg-[#FFFBEB] dark:bg-[#292011] border-[#FDE68A] dark:border-[#574018] text-[#B45309] dark:text-[#FBBF24]'
                }`}
              >
                <span>
                  {tallyDiff === 0 && 'Matched ✓ Drawer balanced'}
                  {tallyDiff < 0 && 'Short in Drawer'}
                  {tallyDiff > 0 && 'Excess in Drawer'}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  {tallyDiff === 0
                    ? '₹0 diff'
                    : tallyDiff < 0
                      ? `Short by ${formatINR(Math.abs(tallyDiff))}`
                      : `Excess by ${formatINR(tallyDiff)}`}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {(tallySavedNote || (settings?.lastEodDate && !tallySavedNote)) && (
            <p className="text-[11px] text-[#71717A] dark:text-[#A1A19A] font-mono">
              {tallySavedNote ||
                `Last saved tally: ${formatINR(settings?.lastEodCount ?? 0)} on ${formatDisplayDate(
                  settings?.lastEodDate ?? ''
                )}`}
            </p>
          )}
        </form>
      </section>
      )}

      {/* Panel 3: Category Breakdown */}
      {(visiblePanels === 'all' || visiblePanels === 'eod') && (
      <section className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] transition-colors duration-200">
        <div className="px-5 py-4 border-b border-[#E2E0D8] dark:border-[#2C2B27] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F3EE]">
              Expense Category Breakdown
            </h2>
            <p className="text-xs text-[#71717A] dark:text-[#A1A19A] mt-0.5">
              Cash Out distribution · {periodLabel}
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-[#B91C1C] dark:text-[#F87171] tabular-nums">
            {formatINR(expenseBreakdown.grandTotal)}
          </span>
        </div>

        <div className="p-5">
          {expenseBreakdown.rows.length === 0 ? (
            <p className="text-xs text-[#71717A] dark:text-[#A1A19A]">
              No expenses recorded for {periodLabel.toLowerCase()} yet.
            </p>
          ) : (
            <div className="space-y-3.5">
              {expenseBreakdown.rows.map((item) => (
                <div key={item.category} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#18181B] dark:text-[#F4F3EE] truncate">
                      {item.category}
                    </span>
                    <div className="flex items-baseline gap-2 shrink-0">
                      <span className="font-mono font-medium text-[#18181B] dark:text-[#F4F3EE] tabular-nums">
                        {formatINR(item.amount)}
                      </span>
                      <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A19A] w-8 text-right tabular-nums">
                        {item.percent}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-1.5 bg-[#F2F0EA] dark:bg-[#272723] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: Math.max(item.percent, 2) / 100 }}
                      transition={{ duration: 0.28, ease: EASE_OUT }}
                      style={{ transformOrigin: 'left center' }}
                      className="h-full w-full bg-[#B91C1C] dark:bg-[#F87171]"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      )}
    </motion.aside>
  );
};
