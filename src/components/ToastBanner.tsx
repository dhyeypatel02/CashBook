import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, X } from 'lucide-react';

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'positive' | 'negative' | 'neutral';
}

interface ToastBannerProps {
  toast: ToastNotice | null;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:bottom-5 sm:right-5 z-50 pointer-events-none flex justify-center sm:justify-end"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-auto w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2.5 px-4 py-3 sm:py-2.5 border text-xs font-medium ${
              toast.tone === 'positive'
                ? 'bg-[#F0FDF4] dark:bg-[#14261B] border-[#BBF7D0] dark:border-[#1E462C] text-[#15803D] dark:text-[#4ADE80]'
                : toast.tone === 'negative'
                  ? 'bg-[#FEF2F2] dark:bg-[#2B1617] border-[#FECACA] dark:border-[#5C2325] text-[#B91C1C] dark:text-[#F87171]'
                  : 'bg-white dark:bg-[#1A1A18] border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono truncate">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="ml-1 p-1 opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
