import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Loader2, Wallet } from 'lucide-react';

interface OpeningBalanceBannerProps {
  businessName: string;
  onSaveOpening: (cashAmount: number, bankAmount: number) => Promise<void>;
  onDismiss: () => Promise<void>;
}

export const OpeningBalanceBanner: React.FC<OpeningBalanceBannerProps> = ({
  businessName,
  onSaveOpening,
  onDismiss,
}) => {
  const [cashInput, setCashInput] = useState('');
  const [bankInput, setBankInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);

    const cashVal = cashInput.trim() ? Number(cashInput.replace(/,/g, '')) : 0;
    const bankVal = bankInput.trim() ? Number(bankInput.replace(/,/g, '')) : 0;

    if (Number.isNaN(cashVal) || Number.isNaN(bankVal) || cashVal < 0 || bankVal < 0) {
      setError('Enter valid non-negative rupee amounts.');
      return;
    }

    if (cashVal === 0 && bankVal === 0) {
      setError('Enter at least one starting balance, or choose "Start with ₹0".');
      return;
    }

    setSaving(true);
    try {
      await onSaveOpening(cashVal, bankVal);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save opening balance.');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async (): Promise<void> => {
    setSaving(true);
    try {
      await onDismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      aria-label="Record opening balance"
      className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] p-5 sm:p-6 transition-colors duration-200"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 text-xs font-medium text-[#15803D] dark:text-[#4ADE80] mb-1.5">
            <Wallet className="w-3.5 h-3.5" />
            <span>New Ledger Setup · {businessName}</span>
          </div>
          <h2 className="text-base sm:text-lg font-semibold text-[#18181B] dark:text-[#F4F3EE]">
            Record Your Opening Balance
          </h2>
          <p className="text-xs sm:text-sm text-[#71717A] dark:text-[#A1A19A] mt-1">
            Set the physical cash in your drawer and your current Bank / UPI balance to start with
            an accurate register from day one.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 shrink-0"
        >
          <div>
            <label
              htmlFor="opening-cash"
              className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
            >
              Cash in Drawer (₹)
            </label>
            <input
              id="opening-cash"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value)}
              placeholder="e.g., 15000"
              className="w-full sm:w-40 h-10 px-3 text-[16px] sm:text-sm ledger-num bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
            />
          </div>

          <div>
            <label
              htmlFor="opening-bank"
              className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
            >
              Bank &amp; UPI (₹)
            </label>
            <input
              id="opening-bank"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={bankInput}
              onChange={(e) => setBankInput(e.target.value)}
              placeholder="e.g., 85000"
              className="w-full sm:w-40 h-10 px-3 text-[16px] sm:text-sm ledger-num bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
            />
          </div>

          <div className="flex items-center gap-2">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={saving}
              className="h-10 px-4 bg-[#15803D] text-white text-xs sm:text-sm font-medium hover:bg-[#166534] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  Save Opening
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={saving}
              onClick={handleSkip}
              className="h-10 px-3 text-xs font-medium text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] border border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#151513] hover:bg-[#F7F6F2] dark:hover:bg-[#1E1E1B] transition-colors whitespace-nowrap cursor-pointer"
            >
              Start with ₹0
            </motion.button>
          </div>
        </form>
      </div>

      {error && (
        <p role="alert" className="text-xs text-[#B91C1C] dark:text-[#F87171] mt-3">
          {error}
        </p>
      )}
    </motion.section>
  );
};
