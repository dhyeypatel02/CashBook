import React from 'react';
import { motion } from 'motion/react';
import { BookOpen, LogOut } from 'lucide-react';
import type { UserProfile } from '../types/ledger';
import type { ThemeMode } from '../hooks/useTheme';
import { ThemeToggle } from './ThemeToggle';

interface TopBarProps {
  profile: UserProfile | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignOut: () => void;
  signingOut: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  profile,
  theme,
  onToggleTheme,
  onSignOut,
  signingOut,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white dark:bg-[#1A1A18] border-b border-[#E2E0D8] dark:border-[#2C2B27] transition-colors duration-200">
      <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Brand mark */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 bg-[#18181B] dark:bg-[#F4F3EE] text-[#F7F6F2] dark:text-[#121210] flex items-center justify-center shrink-0 transition-colors">
            <BookOpen className="w-3.5 h-3.5" strokeWidth={2} />
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <span className="text-sm sm:text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EE] whitespace-nowrap shrink-0">
              CashBook
            </span>
            {profile && (
              <span className="sm:hidden text-xs text-[#71717A] dark:text-[#A1A19A] truncate max-w-[110px]">
                · {profile.name}
              </span>
            )}
          </div>
        </div>

        {/* Zone 2 & 3: Client identity (desktop/tablet), theme toggle, and Sign Out */}
        <div className="flex items-center gap-2 sm:gap-5 min-w-0 shrink-0">
          {profile && (
            <div className="hidden sm:flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-[#18181B] dark:text-[#F4F3EE] truncate max-w-[200px] lg:max-w-[260px]">
                {profile.name}
              </span>
              {profile.clientId && (
                <>
                  <span
                    className="hidden md:inline text-[#E2E0D8] dark:text-[#2C2B27]"
                    aria-hidden="true"
                  >
                    /
                  </span>
                  <span className="hidden md:inline text-xs font-mono text-[#71717A] dark:text-[#A1A19A] truncate max-w-[150px]">
                    ID: {profile.clientId}
                  </span>
                </>
              )}
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSignOut}
              disabled={signingOut}
              aria-label="Sign Out"
              className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-8 px-2.5 sm:px-3 text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] bg-[#F7F6F2] dark:bg-[#1E1E1B] border border-[#E2E0D8] dark:border-[#2C2B27] hover:bg-[#ECEAE3] dark:hover:bg-[#272723] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Sign Out</span>
            </motion.button>
          </div>
        </div>
      </div>
    </header>
  );
};
