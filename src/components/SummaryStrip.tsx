import React from 'react';
import { motion } from 'motion/react';
import { formatINR } from '../lib/parser';

interface SummaryStripProps {
  periodLabel: string;
  periodNetBalance: number;
  periodCashIn: number;
  periodCashOut: number;
  liveCashDrawerBalance: number;
  liveBankUpiBalance: number;
  loading: boolean;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const SummaryStrip: React.FC<SummaryStripProps> = ({
  periodLabel,
  periodNetBalance,
  periodCashIn,
  periodCashOut,
  liveCashDrawerBalance,
  liveBankUpiBalance,
  loading,
}) => {
  if (loading) {
    return (
      <section
        aria-label="Financial summary loading"
        className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] grid grid-cols-2 lg:grid-cols-4"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="p-3.5 sm:p-5 space-y-2 animate-pulse border-b lg:border-b-0 odd:border-r lg:border-r lg:last:border-r-0 border-[#E2E0D8] dark:border-[#2C2B27]"
          >
            <div className="h-3 w-20 bg-[#ECEAE3] dark:bg-[#272723]" />
            <div className="h-6 w-28 bg-[#ECEAE3] dark:bg-[#272723]" />
            <div className="h-2.5 w-16 bg-[#F2F0EA] dark:bg-[#20201D]" />
          </div>
        ))}
      </section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      aria-label="Cashbook summary"
      className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] grid grid-cols-2 lg:grid-cols-4 transition-colors duration-200"
    >
      {/* 1. Net Balance Left */}
      <div className="p-3.5 sm:p-5 border-b lg:border-b-0 border-r border-[#E2E0D8] dark:border-[#2C2B27]">
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span className="text-[11px] sm:text-xs font-medium text-[#71717A] dark:text-[#A1A19A] truncate">
            Net Balance
          </span>
          <span className="text-[10px] sm:text-[11px] font-mono text-[#71717A] dark:text-[#A1A19A] shrink-0">
            {periodLabel}
          </span>
        </div>
        <motion.p
          key={`net-${periodNetBalance}`}
          initial={{ opacity: 0.65, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className={`text-lg sm:text-2xl font-semibold ledger-num tracking-tight truncate ${
            periodNetBalance > 0
              ? 'text-[#15803D] dark:text-[#4ADE80]'
              : periodNetBalance < 0
                ? 'text-[#B91C1C] dark:text-[#F87171]'
                : 'text-[#18181B] dark:text-[#F4F3EE]'
          }`}
        >
          {formatINR(periodNetBalance)}
        </motion.p>
        <p className="hidden sm:block text-xs text-[#71717A] dark:text-[#A1A19A] mt-1">
          Cash In minus Cash Out
        </p>
      </div>

      {/* 2. Physical Cash Drawer */}
      <div className="p-3.5 sm:p-5 border-b lg:border-b-0 lg:border-r border-[#E2E0D8] dark:border-[#2C2B27]">
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span className="text-[11px] sm:text-xs font-medium text-[#71717A] dark:text-[#A1A19A] truncate">
            Cash Drawer
          </span>
          <span className="text-[10px] sm:text-[11px] font-mono text-[#71717A] dark:text-[#A1A19A] shrink-0">
            Cash
          </span>
        </div>
        <motion.p
          key={`cash-${liveCashDrawerBalance}`}
          initial={{ opacity: 0.65, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className={`text-lg sm:text-2xl font-semibold ledger-num tracking-tight truncate ${
            liveCashDrawerBalance < 0
              ? 'text-[#B91C1C] dark:text-[#F87171]'
              : 'text-[#18181B] dark:text-[#F4F3EE]'
          }`}
        >
          {formatINR(liveCashDrawerBalance)}
        </motion.p>
        <p className="hidden sm:block text-xs text-[#71717A] dark:text-[#A1A19A] mt-1">
          Paper cash in till
        </p>
      </div>

      {/* 3. Bank & UPI Balance */}
      <div className="p-3.5 sm:p-5 border-r border-[#E2E0D8] dark:border-[#2C2B27]">
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span className="text-[11px] sm:text-xs font-medium text-[#71717A] dark:text-[#A1A19A] truncate">
            Bank &amp; UPI
          </span>
          <span className="text-[10px] sm:text-[11px] font-mono text-[#71717A] dark:text-[#A1A19A] shrink-0">
            Digital
          </span>
        </div>
        <motion.p
          key={`bank-${liveBankUpiBalance}`}
          initial={{ opacity: 0.65, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          className={`text-lg sm:text-2xl font-semibold ledger-num tracking-tight truncate ${
            liveBankUpiBalance < 0
              ? 'text-[#B91C1C] dark:text-[#F87171]'
              : 'text-[#18181B] dark:text-[#F4F3EE]'
          }`}
        >
          {formatINR(liveBankUpiBalance)}
        </motion.p>
        <p className="hidden sm:block text-xs text-[#71717A] dark:text-[#A1A19A] mt-1">
          Current bank &amp; UPI pool
        </p>
      </div>

      {/* 4. Total Added vs. Spent */}
      <div className="p-3.5 sm:p-5">
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span className="text-[11px] sm:text-xs font-medium text-[#71717A] dark:text-[#A1A19A] truncate">
            In vs. Out
          </span>
          <span className="text-[10px] sm:text-[11px] font-mono text-[#71717A] dark:text-[#A1A19A] shrink-0">
            {periodLabel}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 sm:gap-1">
          <div className="flex items-baseline justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs text-[#71717A] dark:text-[#A1A19A]">In</span>
            <motion.span
              key={`in-${periodCashIn}`}
              initial={{ opacity: 0.65, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="text-xs sm:text-base font-semibold ledger-num text-[#15803D] dark:text-[#4ADE80] truncate"
            >
              +{formatINR(periodCashIn)}
            </motion.span>
          </div>
          <div className="flex items-baseline justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs text-[#71717A] dark:text-[#A1A19A]">Out</span>
            <motion.span
              key={`out-${periodCashOut}`}
              initial={{ opacity: 0.65, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: EASE_OUT }}
              className="text-xs sm:text-base font-semibold ledger-num text-[#B91C1C] dark:text-[#F87171] truncate"
            >
              -{formatINR(periodCashOut)}
            </motion.span>
          </div>
        </div>
      </div>
    </motion.section>
  );
};
