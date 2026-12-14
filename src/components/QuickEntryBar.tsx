import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CornerDownLeft,
  FileCheck2,
  Loader2,
  Plus,
  UserRound,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  ENTRY_CATEGORIES,
  type EntryCategory,
  type EntryType,
  type LedgerEntryInput,
  type PaymentMode,
  type PaymentStatus,
} from '../types/ledger';
import {
  formatINR,
  getCurrentTimeHHmm,
  getTodayISO,
  parseQuickEntry,
} from '../lib/parser';

interface QuickEntryBarProps {
  onRecordEntry: (input: LedgerEntryInput) => Promise<void>;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

const EXAMPLE_SHORTCUTS = [
  'Sales 12500 upi in',
  'Sharma Traders 3400 cash out',
  'Staff Ravi advance 1000 cash out',
];

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const QuickEntryBar: React.FC<QuickEntryBarProps> = ({
  onRecordEntry,
  inputRef,
}) => {
  const [rawText, setRawText] = useState('');

  // Manual overrides (null means follow live parser detection)
  const [typeOverride, setTypeOverride] = useState<EntryType | null>(null);
  const [modeOverride, setModeOverride] = useState<PaymentMode | null>(null);
  const [categoryOverride, setCategoryOverride] = useState<EntryCategory | null>(null);
  const [partyOverride, setPartyOverride] = useState<string | null>(null);
  const [statusOverride, setStatusOverride] = useState<PaymentStatus | null>(null);
  const [gstOverride, setGstOverride] = useState<boolean | null>(null);

  const [showPartyInput, setShowPartyInput] = useState(false);
  const [showDateNote, setShowDateNote] = useState(false);
  const [customDateTime, setCustomDateTime] = useState(false);
  const [entryDate, setEntryDate] = useState(getTodayISO());
  const [entryTime, setEntryTime] = useState(getCurrentTimeHHmm());
  const [note, setNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(() => parseQuickEntry(rawText), [rawText]);

  const effectiveType: EntryType = typeOverride ?? parsed.type;
  const effectiveMode: PaymentMode = modeOverride ?? parsed.paymentMode;
  const effectiveCategory: EntryCategory =
    categoryOverride ??
    (typeOverride && !parsed.detectedTokens.hasExplicitCategory
      ? typeOverride === 'cash_in'
        ? 'Sales & Revenue'
        : 'Office & Petty Cash'
      : parsed.category);
  const effectiveParty: string = partyOverride !== null ? partyOverride : parsed.partyName;
  const effectiveStatus: PaymentStatus = statusOverride ?? parsed.paymentStatus;
  const effectiveGst: boolean = gstOverride !== null ? gstOverride : parsed.hasGstBill;

  const resetForm = (): void => {
    setRawText('');
    setTypeOverride(null);
    setModeOverride(null);
    setCategoryOverride(null);
    setPartyOverride(null);
    setStatusOverride(null);
    setGstOverride(null);
    setShowPartyInput(false);
    setShowDateNote(false);
    setCustomDateTime(false);
    setEntryDate(getTodayISO());
    setEntryTime(getCurrentTimeHHmm());
    setNote('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);

    if (!rawText.trim()) {
      setError('Type an entry like "Sales 12500 upi in" or "Sharma Traders 3400 cash out".');
      return;
    }

    if (parsed.amount === null || parsed.amount <= 0) {
      setError('Include a rupee amount in your entry (e.g., 12500 or 3400).');
      return;
    }

    if (parsed.amount > BLUEPRINT_LIMITS.AMOUNT_MAX) {
      setError('Amount exceeds single-entry limit.');
      return;
    }

    const finalParticulars =
      parsed.particulars.trim() ||
      (effectiveType === 'cash_in' ? 'Cash Receipt' : 'Business Expense');

    setSaving(true);
    try {
      await onRecordEntry({
        date: customDateTime && entryDate ? entryDate : getTodayISO(),
        time: customDateTime && entryTime ? entryTime : getCurrentTimeHHmm(),
        type: effectiveType,
        amount: parsed.amount,
        paymentMode: effectiveMode,
        particulars: finalParticulars,
        category: effectiveCategory,
        partyName: effectiveParty.trim(),
        paymentStatus: effectiveStatus,
        hasGstBill: effectiveGst,
        note: note.trim(),
      });
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record entry.');
    } finally {
      setSaving(false);
    }
  };

  const cyclePendingStatus = (): void => {
    if (effectiveStatus === 'settled') {
      setStatusOverride(effectiveType === 'cash_in' ? 'pending_receive' : 'pending_pay');
    } else if (effectiveStatus === 'pending_receive') {
      setStatusOverride('pending_pay');
    } else {
      setStatusOverride('settled');
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: 0.04, ease: EASE_OUT }}
      aria-label="Fast single-line ledger entry"
      className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] transition-colors duration-200"
    >
      <form onSubmit={handleSubmit}>
        {/* Primary Single-Line Input Row */}
        <div className="flex flex-col sm:flex-row items-stretch border-b border-[#E2E0D8] dark:border-[#2C2B27]">
          <div className="relative flex-1 flex items-center">
            <motion.span
              key={effectiveType}
              initial={{ opacity: 0.4, y: -2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14 }}
              className={`pl-4 pr-2 text-sm font-mono font-semibold select-none shrink-0 ${
                effectiveType === 'cash_in'
                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                  : 'text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {effectiveType === 'cash_in' ? '+₹' : '-₹'}
            </motion.span>
            <input
              ref={inputRef}
              type="text"
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError(null);
              }}
              placeholder='Quick entry: "Sales 12500 upi in" or "Sharma Traders 3400 cash out"'
              aria-label="Quick business cashbook entry"
              className="w-full h-14 pr-4 text-[16px] bg-white dark:bg-[#1A1A18] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:outline-none"
            />
          </div>

          {/* Live Parsed Amount Readout + Submit CTA */}
          <div className="flex items-center justify-between sm:justify-end gap-3 px-3.5 sm:px-4 py-2.5 sm:py-0 sm:border-l border-t sm:border-t-0 border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2]/60 dark:bg-[#151513] sm:bg-white sm:dark:bg-[#1A1A18]">
            {parsed.amount !== null ? (
              <motion.div
                key={`detected-${parsed.amount}-${effectiveType}`}
                initial={{ opacity: 0.5, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.15, ease: EASE_OUT }}
                className="text-left sm:text-right"
              >
                <span className="block text-[11px] text-[#71717A] dark:text-[#A1A19A] leading-none">
                  Detected
                </span>
                <span
                  className={`text-sm font-semibold ledger-num ${
                    effectiveType === 'cash_in'
                      ? 'text-[#15803D] dark:text-[#4ADE80]'
                      : 'text-[#B91C1C] dark:text-[#F87171]'
                  }`}
                >
                  {effectiveType === 'cash_in' ? '+' : '-'}
                  {formatINR(parsed.amount)}
                </span>
              </motion.div>
            ) : (
              <span className="text-xs text-[#71717A] dark:text-[#A1A19A] hidden md:inline whitespace-nowrap">
                Press Enter to post
              </span>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={saving}
              className={`h-11 sm:h-10 px-4 flex-1 sm:flex-none text-sm font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                effectiveType === 'cash_in'
                  ? 'bg-[#15803D] text-white hover:bg-[#166534]'
                  : 'bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] hover:bg-[#27272A] dark:hover:bg-[#E4E2DA]'
              }`}
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Record Entry
                  <CornerDownLeft className="w-3.5 h-3.5 opacity-75 hidden sm:inline" />
                </>
              )}
            </motion.button>
          </div>
        </div>

        {/* Interactive Adjustment Controls Strip */}
        <div className="px-3.5 sm:px-4 py-3 bg-[#F7F6F2]/65 dark:bg-[#151513] flex flex-wrap items-center gap-2 transition-colors duration-200">
          {/* Cash In / Cash Out Toggle */}
          <div
            className="inline-flex border border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#1A1A18]"
            role="group"
            aria-label="Entry direction"
          >
            <button
              type="button"
              onClick={() => setTypeOverride('cash_in')}
              className={`px-3 sm:px-2.5 min-h-[36px] sm:min-h-0 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                effectiveType === 'cash_in'
                  ? 'bg-[#F0FDF4] dark:bg-[#14261B] text-[#15803D] dark:text-[#4ADE80] font-semibold'
                  : 'text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
              }`}
            >
              Cash In (+)
            </button>
            <button
              type="button"
              onClick={() => setTypeOverride('cash_out')}
              className={`px-3 sm:px-2.5 min-h-[36px] sm:min-h-0 py-1.5 text-xs font-medium border-l border-[#E2E0D8] dark:border-[#2C2B27] transition-colors whitespace-nowrap cursor-pointer ${
                effectiveType === 'cash_out'
                  ? 'bg-[#FEF2F2] dark:bg-[#2B1617] text-[#B91C1C] dark:text-[#F87171] font-semibold'
                  : 'text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
              }`}
            >
              Cash Out (-)
            </button>
          </div>

          {/* Payment Mode Toggle */}
          <div
            className="inline-flex border border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#1A1A18]"
            role="group"
            aria-label="Payment mode"
          >
            <button
              type="button"
              onClick={() => setModeOverride('Cash Drawer')}
              className={`px-3 sm:px-2.5 min-h-[36px] sm:min-h-0 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                effectiveMode === 'Cash Drawer'
                  ? 'bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210]'
                  : 'text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
              }`}
            >
              Cash Drawer
            </button>
            <button
              type="button"
              onClick={() => setModeOverride('Bank / UPI')}
              className={`px-3 sm:px-2.5 min-h-[36px] sm:min-h-0 py-1.5 text-xs font-medium border-l border-[#E2E0D8] dark:border-[#2C2B27] transition-colors whitespace-nowrap cursor-pointer ${
                effectiveMode === 'Bank / UPI'
                  ? 'bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210]'
                  : 'text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
              }`}
            >
              Bank / UPI
            </button>
          </div>

          {/* Category Selector */}
          <select
            aria-label="Entry category"
            value={effectiveCategory}
            onChange={(e) => setCategoryOverride(e.target.value as EntryCategory)}
            className="h-[36px] sm:h-[30px] px-2.5 text-xs font-medium bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] cursor-pointer"
          >
            {ENTRY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Party Name Button */}
          <button
            type="button"
            onClick={() => setShowPartyInput((v) => !v)}
            className={`h-[36px] sm:h-[30px] px-2.5 text-xs font-medium border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              effectiveParty || showPartyInput
                ? 'bg-white dark:bg-[#22221E] border-[#18181B] dark:border-[#F4F3EE] text-[#18181B] dark:text-[#F4F3EE]'
                : 'bg-white dark:bg-[#1A1A18] border-[#E2E0D8] dark:border-[#2C2B27] text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
            }`}
          >
            <UserRound className="w-3.5 h-3.5" />
            {effectiveParty ? `Party: ${effectiveParty}` : 'Party Name'}
          </button>

          {/* Pending / Udhaar Toggle */}
          <button
            type="button"
            onClick={cyclePendingStatus}
            className={`h-[36px] sm:h-[30px] px-2.5 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
              effectiveStatus !== 'settled'
                ? 'bg-[#FFFBEB] dark:bg-[#292011] border-[#FDE68A] dark:border-[#574018] text-[#B45309] dark:text-[#FBBF24] font-semibold'
                : 'bg-white dark:bg-[#1A1A18] border-[#E2E0D8] dark:border-[#2C2B27] text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
            }`}
          >
            {effectiveStatus === 'settled' && 'Status: Settled'}
            {effectiveStatus === 'pending_receive' && 'Udhaar: To Collect'}
            {effectiveStatus === 'pending_pay' && 'Udhaar: To Pay'}
          </button>

          {/* GST Bill Toggle */}
          <button
            type="button"
            onClick={() => setGstOverride(!effectiveGst)}
            className={`h-[36px] sm:h-[30px] px-2.5 text-xs font-medium border transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              effectiveGst
                ? 'bg-[#18181B] dark:bg-[#F4F3EE] border-[#18181B] dark:border-[#F4F3EE] text-white dark:text-[#121210]'
                : 'bg-white dark:bg-[#1A1A18] border-[#E2E0D8] dark:border-[#2C2B27] text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            GST Bill
          </button>

          {/* Date & Note Toggle */}
          <button
            type="button"
            onClick={() => setShowDateNote((v) => !v)}
            className={`h-[36px] sm:h-[30px] px-2.5 text-xs font-medium border transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
              showDateNote || note.trim() || customDateTime
                ? 'bg-white dark:bg-[#22221E] border-[#18181B] dark:border-[#F4F3EE] text-[#18181B] dark:text-[#F4F3EE]'
                : 'bg-white dark:bg-[#1A1A18] border-[#E2E0D8] dark:border-[#2C2B27] text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            {customDateTime ? entryDate : 'Date / Note'}
          </button>
        </div>

        {/* Animated Optional Party / Date / Note Inline Drawer */}
        <AnimatePresence initial={false}>
          {(showPartyInput || showDateNote) && (
            <motion.div
              key="optional-drawer"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="px-4 py-3 border-t border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#1A1A18] grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              {showPartyInput && (
                <div>
                  <label
                    htmlFor="quick-party"
                    className="block text-[11px] font-medium text-[#71717A] dark:text-[#A1A19A] mb-1"
                  >
                    Customer, Vendor, or Staff Name
                  </label>
                  <input
                    id="quick-party"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.PARTY_NAME_MAX}
                    value={effectiveParty}
                    onChange={(e) => setPartyOverride(e.target.value)}
                    placeholder="e.g., Sharma Traders"
                    className="w-full h-10 sm:h-9 px-2.5 text-[16px] sm:text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                  />
                </div>
              )}

              {showDateNote && (
                <>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label
                        htmlFor="quick-date"
                        className="block text-[11px] font-medium text-[#71717A] dark:text-[#A1A19A] mb-1"
                      >
                        Entry Date
                      </label>
                      <input
                        id="quick-date"
                        type="date"
                        value={entryDate}
                        onChange={(e) => {
                          setEntryDate(e.target.value);
                          setCustomDateTime(true);
                        }}
                        className="w-full h-10 sm:h-9 px-2.5 text-[14px] sm:text-xs font-mono bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                      />
                    </div>
                    <div className="w-28 sm:w-24">
                      <label
                        htmlFor="quick-time"
                        className="block text-[11px] font-medium text-[#71717A] dark:text-[#A1A19A] mb-1"
                      >
                        Time
                      </label>
                      <input
                        id="quick-time"
                        type="time"
                        value={entryTime}
                        onChange={(e) => {
                          setEntryTime(e.target.value);
                          setCustomDateTime(true);
                        }}
                        className="w-full h-10 sm:h-9 px-2 text-[14px] sm:text-xs font-mono bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="quick-note"
                      className="block text-[11px] font-medium text-[#71717A] dark:text-[#A1A19A] mb-1"
                    >
                      Note / Invoice Ref
                    </label>
                    <input
                      id="quick-note"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.NOTE_MAX}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Bill no. or memo"
                      className="w-full h-10 sm:h-9 px-2.5 text-[16px] sm:text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                    />
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Helpful Examples or Validation Message */}
        <div className="px-4 py-2 border-t border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#1A1A18] flex flex-wrap items-center justify-between gap-2 text-xs">
          {error ? (
            <span role="alert" className="text-[#B91C1C] dark:text-[#F87171] font-medium">
              {error}
            </span>
          ) : rawText.trim() ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#71717A] dark:text-[#A1A19A]">
              <span>Will record:</span>
              <span className="font-medium text-[#18181B] dark:text-[#F4F3EE]">
                {parsed.particulars || '—'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{effectiveCategory}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{effectiveMode}</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#71717A] dark:text-[#A1A19A]">
              <span>Try:</span>
              {EXAMPLE_SHORTCUTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setRawText(sample);
                    setTypeOverride(null);
                    setModeOverride(null);
                    setCategoryOverride(null);
                    setPartyOverride(null);
                    setStatusOverride(null);
                    setGstOverride(null);
                    inputRef?.current?.focus();
                  }}
                  className="font-mono text-[11px] text-[#18181B] dark:text-[#F4F3EE] hover:text-[#15803D] dark:hover:text-[#4ADE80] underline decoration-[#E2E0D8] dark:decoration-[#2C2B27] hover:decoration-[#15803D] dark:hover:decoration-[#4ADE80] underline-offset-2 cursor-pointer transition-colors"
                >
                  “{sample}”
                </button>
              ))}
            </div>
          )}
        </div>
      </form>
    </motion.section>
  );
};
