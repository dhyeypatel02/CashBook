import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { auth, FIREBASE_PROJECT_ID } from '../lib/firebase';
import {
  clientIdToAuthEmail,
  createUserProfileAndSettings,
  normalizeClientId,
} from '../lib/ledgerService';
import type { ThemeMode } from '../hooks/useTheme';
import { BLUEPRINT_LIMITS, type UserProfile } from '../types/ledger';
import { ThemeToggle } from './ThemeToggle';

type AuthTab = 'signin' | 'signup';

interface AuthGateProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignupStart: () => void;
  onSignupSuccess: (profile: UserProfile) => void;
  onSignupError: () => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const AuthGate: React.FC<AuthGateProps> = ({
  theme,
  onToggleTheme,
  onSignupStart,
  onSignupSuccess,
  onSignupError,
}) => {
  const [activeTab, setActiveTab] = useState<AuthTab>('signin');

  // Client Login fields
  const [loginClientId, setLoginClientId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Create Client Account fields (Name, Client ID, Password)
  const [clientName, setClientName] = useState('');
  const [createClientId, setCreateClientId] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePass, setShowCreatePass] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [accountNotFoundId, setAccountNotFoundId] = useState<string | null>(null);
  const [providerDisabledError, setProviderDisabledError] = useState(false);

  const switchTab = (tab: AuthTab): void => {
    setActiveTab(tab);
    setErrorMsg(null);
    setAccountNotFoundId(null);
    setProviderDisabledError(false);
  };

  const handleCreateWithClientIdShortcut = (): void => {
    if (accountNotFoundId) {
      setCreateClientId(accountNotFoundId);
    }
    setActiveTab('signup');
    setErrorMsg(null);
    setAccountNotFoundId(null);
    setProviderDisabledError(false);
  };

  const handleSignIn = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setAccountNotFoundId(null);
    setProviderDisabledError(false);

    const normalizedId = normalizeClientId(loginClientId);
    if (!BLUEPRINT_LIMITS.CLIENT_ID_PATTERN.test(normalizedId)) {
      setErrorMsg('Enter a valid Client ID (3–32 characters: letters, numbers, - or _).');
      return;
    }
    if (loginPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, clientIdToAuthEmail(normalizedId), loginPassword);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';

      if (
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials' ||
        code === 'auth/wrong-password'
      ) {
        setAccountNotFoundId(normalizedId);
        setErrorMsg('No client account found with these details. Please create an account first.');
      } else if (code === 'auth/operation-not-allowed') {
        setProviderDisabledError(true);
        setErrorMsg('Password authentication is not enabled in Firebase.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('Too many attempts. Please wait a moment and try again.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Network error. Check your internet connection.');
      } else {
        setErrorMsg('Unable to sign in. Check your Client ID and password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setErrorMsg(null);
    setAccountNotFoundId(null);
    setProviderDisabledError(false);

    const cleanName = clientName.trim();
    const normalizedId = normalizeClientId(createClientId);

    if (!cleanName) {
      setErrorMsg('Enter your name.');
      return;
    }
    if (!BLUEPRINT_LIMITS.CLIENT_ID_PATTERN.test(normalizedId)) {
      setErrorMsg('Client ID must be 3–32 characters (letters, numbers, - or _).');
      return;
    }
    if (createPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    onSignupStart();
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        clientIdToAuthEmail(normalizedId),
        createPassword
      );
      try {
        await updateProfile(credential.user, { displayName: cleanName });
      } catch {
        // Non-fatal
      }
      const createdProfile = await createUserProfileAndSettings(credential.user.uid, {
        name: cleanName,
        clientId: normalizedId,
      });
      onSignupSuccess(createdProfile);
    } catch (err: unknown) {
      onSignupError();
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';

      if (code === 'auth/email-already-in-use') {
        setErrorMsg(`Client ID "${normalizedId}" is already registered. Sign in instead.`);
      } else if (code === 'auth/weak-password') {
        setErrorMsg('Password must be at least 6 characters.');
      } else if (code === 'auth/operation-not-allowed') {
        setProviderDisabledError(true);
        setErrorMsg('Password authentication is not enabled in Firebase.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Could not create account.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F7F6F2] dark:bg-[#121210] text-[#18181B] dark:text-[#F4F3EE] flex flex-col items-center justify-center px-4 py-8 transition-colors duration-200">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: EASE_OUT }}
        className="w-full max-w-[420px]"
      >
        {/* Minimal Brand Header + Dark Mode Toggle */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-[#18181B] dark:bg-[#F4F3EE] text-[#F7F6F2] dark:text-[#121210] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" strokeWidth={2} />
            </div>
            <span className="text-base font-bold tracking-tight text-[#18181B] dark:text-[#F4F3EE] whitespace-nowrap">
              CashBook
            </span>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        {/* Focused Auth Card Only */}
        <div className="bg-white dark:bg-[#1A1A18] border border-[#E2E0D8] dark:border-[#2C2B27] p-5 sm:p-7 transition-colors duration-200">
          {/* Animated Sliding Tab Switcher */}
          <div
            className="grid grid-cols-2 border border-[#E2E0D8] dark:border-[#2C2B27] bg-[#F7F6F2] dark:bg-[#151513] p-1 mb-6 relative"
            role="tablist"
            aria-label="Client authentication mode"
          >
            {(
              [
                { id: 'signin', label: 'Client Login' },
                { id: 'signup', label: 'Create Account' },
              ] as const
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => switchTab(tab.id)}
                  className={`relative min-h-[40px] px-3 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer z-10 ${
                    isSelected
                      ? 'text-[#18181B] dark:text-[#F4F3EE]'
                      : 'text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="auth-tab-indicator"
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="absolute inset-0 bg-white dark:bg-[#22221E] border border-[#E2E0D8] dark:border-[#35342E] -z-10"
                    />
                  )}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Error Notice */}
          <AnimatePresence initial={false}>
            {errorMsg && (
              <motion.div
                key="auth-error"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                role="alert"
                className={`mb-5 p-3.5 border text-sm ${
                  accountNotFoundId
                    ? 'bg-[#FFFBEB] dark:bg-[#292011] border-[#FDE68A] dark:border-[#574018] text-[#92400E] dark:text-[#FBBF24]'
                    : 'bg-[#FEF2F2] dark:bg-[#2B1617] border-[#FECACA] dark:border-[#5C2325] text-[#B91C1C] dark:text-[#F87171]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-2.5 flex-1">
                    <p className="text-xs sm:text-sm font-medium leading-snug">{errorMsg}</p>

                    {accountNotFoundId && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={handleCreateWithClientIdShortcut}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 text-xs font-semibold bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] hover:bg-[#27272A] dark:hover:bg-[#E4E2DA] transition-colors cursor-pointer"
                      >
                        Create Account with “{accountNotFoundId}”
                        <ArrowRight className="w-3.5 h-3.5" />
                      </motion.button>
                    )}

                    {providerDisabledError && (
                      <div className="text-xs text-[#71717A] dark:text-[#A1A19A] bg-white dark:bg-[#1A1A18] border border-[#FECACA] dark:border-[#5C2325] p-2.5 space-y-1">
                        <p>
                          Enable <span className="font-semibold text-[#18181B] dark:text-[#F4F3EE]">Email/Password</span> in Firebase Console:
                        </p>
                        <a
                          href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#18181B] dark:text-[#F4F3EE] underline underline-offset-2"
                        >
                          Open Providers
                          <ArrowRight className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'signin' ? (
              <motion.form
                key="signin-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                onSubmit={handleSignIn}
                className="space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="login-client-id"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1.5"
                  >
                    Client ID
                  </label>
                  <input
                    id="login-client-id"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    maxLength={BLUEPRINT_LIMITS.CLIENT_ID_MAX}
                    value={loginClientId}
                    onChange={(e) => setLoginClientId(e.target.value)}
                    placeholder="Enter Client ID"
                    className="w-full h-12 px-3.5 text-[16px] font-mono bg-white dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] placeholder:font-sans focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showLoginPass ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full h-12 pl-3.5 pr-12 text-[16px] bg-white dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                      className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] cursor-pointer"
                    >
                      {showLoginPass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.99 }}
                  disabled={submitting}
                  className="w-full h-12 px-4 bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] text-sm font-medium hover:bg-[#27272A] dark:hover:bg-[#E4E2DA] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </motion.form>
            ) : (
              <motion.form
                key="signup-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                onSubmit={handleSignUp}
                className="space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1.5"
                  >
                    Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Enter name"
                    className="w-full h-12 px-3.5 text-[16px] bg-white dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-client-id"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1.5"
                  >
                    Client ID
                  </label>
                  <input
                    id="signup-client-id"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    maxLength={BLUEPRINT_LIMITS.CLIENT_ID_MAX}
                    value={createClientId}
                    onChange={(e) => setCreateClientId(e.target.value)}
                    placeholder="e.g., patel_01"
                    className="w-full h-12 px-3.5 text-[16px] font-mono bg-white dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] placeholder:font-sans focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-xs font-medium text-[#18181B] dark:text-[#F4F3EE] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showCreatePass ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={createPassword}
                      onChange={(e) => setCreatePassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full h-12 pl-3.5 pr-12 text-[16px] bg-white dark:bg-[#151513] border border-[#E2E0D8] dark:border-[#2C2B27] text-[#18181B] dark:text-[#F4F3EE] placeholder:text-[#A1A1AA] dark:placeholder:text-[#6B6A64] focus:outline-none focus:border-[#18181B] dark:focus:border-[#F4F3EE] transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePass((v) => !v)}
                      aria-label={showCreatePass ? 'Hide password' : 'Show password'}
                      className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-[#71717A] dark:text-[#A1A19A] hover:text-[#18181B] dark:hover:text-[#F4F3EE] cursor-pointer"
                    >
                      {showCreatePass ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.99 }}
                  disabled={submitting}
                  className="w-full h-12 px-4 bg-[#18181B] dark:bg-[#F4F3EE] text-white dark:text-[#121210] text-sm font-medium hover:bg-[#27272A] dark:hover:bg-[#E4E2DA] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      Create Account
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
