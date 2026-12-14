import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2, X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  ENTRY_CATEGORIES,
  type EntryCategory,
  type EntryType,
  type LedgerEntry,
  type LedgerEntryInput,
  type PaymentMode,
  type PaymentStatus,
} from '../types/ledger';

interface EditEntryModalProps {
  entry: LedgerEntry | null;
  onClose: () => void;
  onSave: (entryId: string, updated: LedgerEntryInput) => Promise<void>;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const EditEntryModal: React.FC<EditEntryModalProps> = ({
  entry,
  onClose,
  onSave,
}) => {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [type, setType] = useState<EntryType>('cash_out');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash Drawer');
  const [particulars, setParticulars] = useState('');
  const [category, setCategory] = useState<EntryCategory>('Office & Petty Cash');
  const [partyName, setPartyName] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('settled');
  const [hasGstBill, setHasGstBill] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!entry) return;
    setDate(entry.date);
    setTime(entry.time);
    setType(entry.type);
    setAmount(String(entry.amount));
    setPaymentMode(entry.paymentMode);
    setParticulars(entry.particulars);
    setCategory(entry.category);
    setPartyName(entry.partyName);
    setPaymentStatus(entry.paymentStatus);
    setHasGstBill(entry.hasGstBill);
    setNote(entry.note);
    setError(null);
  }, [entry]);

  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, onClose]);

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!entry) return;
    setError(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter an amount greater than ₹0.');
      return;
    }
    if (!particulars.trim()) {
      setError('Particulars cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      await onSave(entry.id, {
        date,
        time,
        type,
        amount: parsedAmount,
        paymentMode,
        particulars: particulars.trim(),
        category,
        partyName: partyName.trim(),
        paymentStatus,
        hasGstBill,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {entry && (
        <motion.div
          key="edit-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 bg-[#18181B]/50 dark:bg-black/70 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-entry-title"
        >
          <motion.div
            key="edit-modal-card"
            initial={{ opacity: 0, y: 20, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.99 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="w-full sm:max-w-lg bg-white dark:bg-[#1A1A18] border-t sm:border border-[#E2E0D8] dark:border-[#2C2B27] max-h-[92dvh] overflow-y-auto pb-4 sm:pb-0"
          >
            <div className="px-5 py-4 border-b border-[#E2E0D8] dark:border-[#2C2B27] flex items-center justify-between">
              <h2
                id="edit-entry-title"
                className="text-base font-semibold text-[#18181B] dark:text-[#F4F3EE]"
              >
                Edit Ledger Entry
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1 text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {error && (
                <div className="p-3 bg-[#FEF2F2] dark:bg-[#2B1617] border border-[#FECACA] dark:border-[#5C2325] text-xs text-[#B91C1C] dark:text-[#F87171]">
                  {error}
                </div>
              )}

              {/* Type & Mode */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1">
                    Entry Type
                  </label>
                  <div className="grid grid-cols-2 border border-[#E2E0D8] dark:border-[#2C2B27]">
                    <button
                      type="button"
                      onClick={() => setType('cash_in')}
                      className={`py-2 text-xs font-medium cursor-pointer transition-colors ${
                        type === 'cash_in'
                          ? 'bg-[#F0FDF4] dark:bg-[#14261B] text-[#15803D] dark:text-[#4ADE80] font-semibold'
                          : 'bg-white dark:bg-[#151513] text-[#71717A] dark:text-[#A1A19A]'
                      }`}
                    >
                      Cash In +
                    </button>
                    <button
                      type="button"
                      onClick={() => setType('cash_out')}
                      className={`py-2 text-xs font-medium border-l border-[#E2E0D8] dark:border-[#2C2B27] cursor-pointer transition-colors ${
                        type === 'cash_out'
                          ? 'bg-[#FEF2F2] dark:bg-[#2B1617] text-[#B91C1C] dark:text-[#F87171] font-semibold'
                          : 'bg-white dark:bg-[#151513] text-[#71717A] dark:text-[#A1A19A]'
                      }`}
                    >
                      Cash Out -
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1">
                    Payment Mode
                  </label>
                  <div className="grid grid-cols-2 border border-[#E2E0D8] dark:border-[#2C2B27]">
                    <button
                      type="button"
                      onClick={() => setPaymentMode('Cash Drawer')}
                      className={`py-2 text-xs font-medium cursor-pointer transition-colors ${
                        paymentMode === 'Cash Drawer'
                          ? 'bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210]'
                          : 'bg-white dark:bg-[#151513] text-[#71717A] dark:text-[#A1A19A]'
                      }`}
                    >
                      Cash
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMode('Bank / UPI')}
                      className={`py-2 text-xs font-medium border-l border-[#E2E0D8] dark:border-[#2C2B27] cursor-pointer transition-colors ${
                        paymentMode === 'Bank / UPI'
                          ? 'bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210]'
                          : 'bg-white dark:bg-[#151513] text-[#71717A] dark:text-[#A1A19A]'
                      }`}
                    >
                      Bank / UPI
                    </button>
                  </div>
                </div>
              </div>

              {/* Amount, Date, Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="edit-amount"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                  >
                    Amount (₹)
                  </label>
                  <input
                    id="edit-amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full h-10 px-3 text-[16px] sm:text-sm ledger-num bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-date"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                  >
                    Date
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full h-10 px-2.5 text-xs font-mono bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-time"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                  >
                    Time
                  </label>
                  <input
                    id="edit-time"
                    type="time"
                    required
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full h-10 px-2.5 text-xs font-mono bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                  />
                </div>
              </div>

              {/* Particulars */}
              <div>
                <label
                  htmlFor="edit-particulars"
                  className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                >
                  Particulars
                </label>
                <input
                  id="edit-particulars"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.PARTICULARS_MAX}
                  value={particulars}
                  onChange={(e) => setParticulars(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                />
              </div>

              {/* Category & Party */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="edit-category"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="edit-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EntryCategory)}
                    className="w-full h-10 px-2.5 text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                  >
                    {ENTRY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-party"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                  >
                    Party Name (Optional)
                  </label>
                  <input
                    id="edit-party"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.PARTY_NAME_MAX}
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value)}
                    placeholder="Supplier, customer, or staff"
                    className="w-full h-10 px-3 text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                  />
                </div>
              </div>

              {/* Payment Status & GST */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div>
                  <label
                    htmlFor="edit-status"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                  >
                    Settlement / Udhaar Status
                  </label>
                  <select
                    id="edit-status"
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full h-10 px-2.5 text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE]"
                  >
                    <option value="settled">Settled</option>
                    <option value="pending_receive">Pending — To Collect</option>
                    <option value="pending_pay">Pending — To Pay</option>
                  </select>
                </div>

                <label className="h-10 px-3 border border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2] dark:bg-[#151513] flex items-center gap-2.5 text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasGstBill}
                    onChange={(e) => setHasGstBill(e.target.checked)}
                    className="w-4 h-4 accent-[#18181B] dark:accent-[#F4F3EE]"
                  />
                  GST Tax Invoice Attached
                </label>
              </div>

              {/* Note */}
              <div>
                <label
                  htmlFor="edit-note"
                  className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1"
                >
                  Note (Optional)
                </label>
                <textarea
                  id="edit-note"
                  rows={2}
                  maxLength={BLUEPRINT_LIMITS.NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Invoice number, remarks, or payment reference"
                  className="w-full p-2.5 text-sm bg-[#F7F6F2] dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:bg-white dark:focus:bg-[#1E1E1B] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] resize-none"
                />
              </div>

              {/* Actions */}
              <div className="pt-2 border-t border-[#E2E0D8] dark:border-[#2C2B27] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 px-4 text-sm font-medium border border-[#E2E0D8] dark:border-[#2C2B27] bg-white dark:bg-[#151513] text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] cursor-pointer"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.97 }}
                  disabled={saving}
                  className="h-10 px-5 text-sm font-medium bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] hover:bg-[#27272A] dark:hover:bg-[#E4E2DA] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </motion.button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
