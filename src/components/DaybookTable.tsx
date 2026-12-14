import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Pencil, Search, Trash2, X } from 'lucide-react';
import type {
  DateFilterPreset,
  LedgerEntry,
  LedgerEntryWithBalance,
  ModeFilter,
} from '../types/ledger';
import { formatDisplayDate, formatINR } from '../lib/parser';

interface DaybookTableProps {
  entries: LedgerEntryWithBalance[];
  totalEntriesCount: number;
  loading: boolean;
  recentlyAddedId: string | null;
  dateFilter: DateFilterPreset;
  customDate: string;
  searchQuery: string;
  modeFilter: ModeFilter;
  onDateFilterChange: (preset: DateFilterPreset) => void;
  onCustomDateChange: (date: string) => void;
  onSearchChange: (q: string) => void;
  onModeFilterChange: (mode: ModeFilter) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onFocusQuickEntry: () => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const DaybookTable: React.FC<DaybookTableProps> = ({
  entries,
  totalEntriesCount,
  loading,
  recentlyAddedId,
  dateFilter,
  customDate,
  searchQuery,
  modeFilter,
  onDateFilterChange,
  onCustomDateChange,
  onSearchChange,
  onModeFilterChange,
  onEditEntry,
  onDeleteEntry,
  onFocusQuickEntry,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleConfirmDelete = async (entryId: string): Promise<void> => {
    setDeletingId(entryId);
    try {
      await onDeleteEntry(entryId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: 0.06, ease: EASE_OUT }}
      aria-label="Chronological daybook register"
      className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] flex flex-col transition-colors duration-200"
    >
      {/* Header & Filter Toolbar */}
      <div className="p-4 sm:p-5 border-b border-[#E2E0D8] dark:border-[#2C2B27] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#18181B] dark:text-[#F4F3EE]">
              Chronological Daybook
            </h2>
            <p className="text-xs text-[#71717A] dark:text-[#A1A19A] mt-0.5">
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'} shown
              {totalEntriesCount !== entries.length ? ` of ${totalEntriesCount} total` : ''}
            </p>
          </div>

          {/* Date Filter Segmented Buttons */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div
              className="inline-flex border border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2] dark:bg-[#151513] p-0.5 max-w-full overflow-x-auto"
              role="group"
              aria-label="Date range filter"
            >
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'month', label: 'This Month' },
                  { id: 'all', label: 'All Time' },
                  { id: 'custom', label: 'Date' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onDateFilterChange(item.id)}
                  className={`px-3 sm:px-2.5 min-h-[34px] sm:min-h-0 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dateFilter === item.id
                      ? 'bg-white dark:bg-[#22221E] text-[#18181B] dark:text-[#F4F3EE] border border-[#E2E0D8] dark:border-[#35342E]'
                      : 'text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] border border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {dateFilter === 'custom' && (
              <input
                type="date"
                aria-label="Select custom date"
                value={customDate}
                onChange={(e) => onCustomDateChange(e.target.value)}
                className="h-[36px] sm:h-[30px] px-2 text-xs font-mono bg-white dark:bg-[#151513] border border-[#18181B] dark:border-[#F4F3EE] text-[#18181B] dark:text-[#F4F3EE] focus:outline-none"
              />
            )}
          </div>
        </div>

        {/* Search + Mode Filter Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#71717A] dark:text-[#A1A19A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search particulars, party name, or note..."
              aria-label="Search daybook entries"
              className="w-full h-10 sm:h-9 pl-8 pr-8 text-[16px] sm:text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            className="inline-flex border border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2] dark:bg-[#151513] p-0.5 max-w-full overflow-x-auto"
            role="group"
            aria-label="Mode and GST filter"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'Cash Drawer', label: 'Cash Drawer' },
                { id: 'Bank / UPI', label: 'Bank / UPI' },
                { id: 'gst', label: 'GST Bills' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onModeFilterChange(item.id)}
                className={`px-3 sm:px-2.5 min-h-[34px] sm:min-h-0 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  modeFilter === item.id
                    ? 'bg-white dark:bg-[#22221E] text-[#18181B] dark:text-[#F4F3EE] border border-[#E2E0D8] dark:border-[#35342E]'
                    : 'text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] border border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="divide-y divide-[#E2E0D8] dark:divide-[#2C2B27]">
          {[0, 1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="space-y-1.5 w-24">
                <div className="h-3.5 w-20 bg-[#ECEAE3] dark:bg-[#272723]" />
                <div className="h-3 w-12 bg-[#F2F0EA] dark:bg-[#20201D]" />
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-48 bg-[#ECEAE3] dark:bg-[#272723]" />
                <div className="h-3 w-32 bg-[#F2F0EA] dark:bg-[#20201D]" />
              </div>
              <div className="h-4 w-24 bg-[#ECEAE3] dark:bg-[#272723]" />
              <div className="h-4 w-24 bg-[#ECEAE3] dark:bg-[#272723]" />
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        /* Empty State */
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.18 }}
          className="px-6 py-14 text-center"
        >
          <p className="text-sm font-medium text-[#18181B] dark:text-[#F4F3EE]">
            {totalEntriesCount === 0
              ? 'Your daybook is clean and ready for its first entry.'
              : 'No ledger entries match the current filters.'}
          </p>
          <p className="text-xs text-[#71717A] dark:text-[#A1A19A] mt-1.5 max-w-md mx-auto">
            {totalEntriesCount === 0
              ? 'Use the quick entry bar above to record a sale, expense, or vendor payment—or save your opening balances first.'
              : 'Try switching the date range to All Time or clearing your search query.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {totalEntriesCount === 0 ? (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={onFocusQuickEntry}
                className="px-4 py-2 text-xs font-medium bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] hover:bg-[#27272A] dark:hover:bg-[#E4E2DA] transition-colors cursor-pointer"
              >
                Record First Entry
              </motion.button>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  onDateFilterChange('all');
                  onModeFilterChange('all');
                  onSearchChange('');
                }}
                className="px-4 py-2 text-xs font-medium border border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2] dark:bg-[#151513] text-[#18181B] dark:text-[#F4F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#22221E] transition-colors cursor-pointer"
              >
                Reset Filters
              </motion.button>
            )}
          </div>
        </motion.div>
      ) : (
        <>
          {/* Desktop Register Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2] dark:bg-[#151513] text-[11px] font-semibold text-[#71717A] dark:text-[#A1A19A]">
                  <th className="py-2.5 pl-5 pr-3 font-medium whitespace-nowrap">Date / Time</th>
                  <th className="py-2.5 px-3 font-medium">Particulars &amp; Party</th>
                  <th className="py-2.5 px-3 font-medium whitespace-nowrap">Mode</th>
                  <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">
                    Amount (₹)
                  </th>
                  <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">
                    Running Bal.
                  </th>
                  <th className="py-2.5 pl-2 pr-5 font-medium text-right whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D8] dark:divide-[#2C2B27] text-sm">
                <AnimatePresence initial={false}>
                  {entries.map((entry) => {
                    const isIn = entry.type === 'cash_in';
                    const isConfirming = confirmDeleteId === entry.id;
                    const isJustAdded = recentlyAddedId === entry.id;
                    return (
                      <motion.tr
                        key={entry.id}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className={`hover:bg-[#F7F6F2]/75 dark:hover:bg-[#22221E]/75 transition-colors align-top ${
                          isJustAdded
                            ? isIn
                              ? 'bg-[#F0FDF4]/80 dark:bg-[#14261B]/60'
                              : 'bg-[#FEF2F2]/70 dark:bg-[#2B1617]/50'
                            : ''
                        }`}
                      >
                        {/* Date / Time */}
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <div className="text-xs font-mono font-medium text-[#18181B] dark:text-[#F4F3EE] tabular-nums">
                            {formatDisplayDate(entry.date)}
                          </div>
                          <div className="text-[11px] font-mono text-[#71717A] dark:text-[#A1A19A] mt-0.5 tabular-nums">
                            {entry.time}
                          </div>
                        </td>

                        {/* Particulars, Party, Category & Note */}
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-medium text-[#18181B] dark:text-[#F4F3EE] leading-snug">
                              {entry.particulars}
                            </span>
                            {entry.hasGstBill && (
                              <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 border border-[#18181B] dark:border-[#F4F3EE] text-[#18181B] dark:text-[#F4F3EE] leading-none">
                                GST
                              </span>
                            )}
                            {entry.paymentStatus === 'pending_receive' && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 bg-[#FFFBEB] dark:bg-[#292011] border border-[#FDE68A] dark:border-[#574018] text-[#B45309] dark:text-[#FBBF24] leading-none">
                                Udhaar · Collect
                              </span>
                            )}
                            {entry.paymentStatus === 'pending_pay' && (
                              <span className="text-[10px] font-medium px-1.5 py-0.5 bg-[#FFFBEB] dark:bg-[#292011] border border-[#FDE68A] dark:border-[#574018] text-[#B45309] dark:text-[#FBBF24] leading-none">
                                Udhaar · Pay
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#71717A] dark:text-[#A1A19A] mt-0.5">
                            <span>{entry.category}</span>
                            {entry.partyName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#18181B] dark:text-[#F4F3EE] font-medium">
                                  Party: {entry.partyName}
                                </span>
                              </>
                            )}
                            {entry.note && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[240px]" title={entry.note}>
                                  {entry.note}
                                </span>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Mode Stamp */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block text-[11px] font-mono font-medium px-1.5 py-0.5 border ${
                              entry.paymentMode === 'Cash Drawer'
                                ? 'bg-[#F7F6F2] dark:bg-[#151513] border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE]'
                                : 'bg-white dark:bg-[#1A1A18] border-[#E2E0D8] dark:border-[#2C2B27] text-[#52525B] dark:text-[#A1A19A]'
                            }`}
                          >
                            {entry.paymentMode === 'Cash Drawer' ? 'CASH' : 'UPI/BANK'}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <span
                            className={`font-semibold ledger-num ${
                              isIn
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : 'text-[#B91C1C] dark:text-[#F87171]'
                            }`}
                          >
                            {isIn ? '+' : '-'}
                            {formatINR(entry.amount)}
                          </span>
                        </td>

                        {/* Running Balance */}
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ledger-num ${
                              entry.runningBalance < 0
                                ? 'text-[#B91C1C] dark:text-[#F87171]'
                                : 'text-[#18181B] dark:text-[#F4F3EE]'
                            }`}
                          >
                            {formatINR(entry.runningBalance)}
                          </span>
                        </td>

                        {/* Edit / Delete Actions */}
                        <td className="py-3 pl-2 pr-5 text-right whitespace-nowrap">
                          {isConfirming ? (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.94 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ duration: 0.14 }}
                              className="inline-flex items-center gap-1.5"
                            >
                              <button
                                type="button"
                                disabled={deletingId === entry.id}
                                onClick={() => handleConfirmDelete(entry.id)}
                                className="px-2 py-1 text-[11px] font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] cursor-pointer"
                              >
                                {deletingId === entry.id ? '...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-[11px] font-medium border border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#151513] text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </motion.div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onEditEntry(entry)}
                                aria-label={`Edit ${entry.particulars}`}
                                className="p-1.5 text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#272723] transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(entry.id)}
                                aria-label={`Delete ${entry.particulars}`}
                                className="p-1.5 text-[#71717A] dark:text-[#A1A19A] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1617] transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Feed */}
          <div className="md:hidden divide-y divide-[#E2E0D8] dark:divide-[#2C2B27]">
            <AnimatePresence initial={false}>
              {entries.map((entry) => {
                const isIn = entry.type === 'cash_in';
                const isConfirming = confirmDeleteId === entry.id;
                const isJustAdded = recentlyAddedId === entry.id;
                return (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className={`p-4 space-y-2 transition-colors ${
                      isJustAdded
                        ? isIn
                          ? 'bg-[#F0FDF4]/80 dark:bg-[#14261B]/60'
                          : 'bg-[#FEF2F2]/70 dark:bg-[#2B1617]/50'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#18181B] dark:text-[#F4F3EE] break-words">
                          {entry.particulars}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#71717A] dark:text-[#A1A19A] mt-0.5">
                          <span className="font-mono text-[11px]">
                            {formatDisplayDate(entry.date)} · {entry.time}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.category}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-semibold ledger-num ${
                            isIn
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#B91C1C] dark:text-[#F87171]'
                          }`}
                        >
                          {isIn ? '+' : '-'}
                          {formatINR(entry.amount)}
                        </p>
                        <p className="text-[11px] font-mono text-[#71717A] dark:text-[#A1A19A] mt-0.5 tabular-nums">
                          Bal {formatINR(entry.runningBalance)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="font-mono font-medium px-1.5 py-0.5 border border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2] dark:bg-[#151513] text-[#18181B] dark:text-[#F4F3EE]">
                          {entry.paymentMode === 'Cash Drawer' ? 'CASH' : 'UPI/BANK'}
                        </span>
                        {entry.partyName && (
                          <span className="text-[#18181B] dark:text-[#F4F3EE] font-medium">
                            · {entry.partyName}
                          </span>
                        )}
                        {entry.hasGstBill && (
                          <span className="font-mono font-semibold px-1.5 py-0.5 border border-[#18181B] dark:border-[#F4F3EE] text-[#18181B] dark:text-[#F4F3EE]">
                            GST
                          </span>
                        )}
                        {entry.paymentStatus !== 'settled' && (
                          <span className="px-1.5 py-0.5 bg-[#FFFBEB] dark:bg-[#292011] border border-[#FDE68A] dark:border-[#574018] text-[#B45309] dark:text-[#FBBF24] font-medium">
                            {entry.paymentStatus === 'pending_receive'
                              ? 'Udhaar · Collect'
                              : 'Udhaar · Pay'}
                          </span>
                        )}
                      </div>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === entry.id}
                            onClick={() => handleConfirmDelete(entry.id)}
                            className="px-2.5 py-1 text-xs font-semibold bg-[#B91C1C] text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 text-xs border border-[#E2E0D8] dark:border-[#2C2B27] text-[#71717A] dark:text-[#A1A19A]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditEntry(entry)}
                            className="p-2 text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]"
                            aria-label={`Edit ${entry.particulars}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            className="p-2 text-[#71717A] dark:text-[#A1A19A] hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                            aria-label={`Delete ${entry.particulars}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </>
      )}
    </motion.section>
  );
};
