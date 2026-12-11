import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, KeyRound, Lock, Phone, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  BUSINESS_CONTACT,
  FIREBASE_PHONE_AUTH_CONSOLE_URL,
  isOwnerPhone,
  normalizeIndianPhoneToE164,
  OWNER_PHONE_E164,
} from '../data/contact';
import {
  auth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from '../lib/firebase';
import { BrandLogo } from './BrandLogo';

type AuthMode = 'quick' | 'sms';
type OtpStep = 'phone' | 'otp';

interface OwnerPhoneLoginCardProps {
  onGoogleOwnerSignIn: () => Promise<void>;
}

function getFirebaseErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code || '')
    : '';
}

function isPhoneProviderSetupError(code: string): boolean {
  return (
    code === 'auth/operation-not-allowed' ||
    code === 'auth/configuration-not-found' ||
    code === 'auth/unauthorized-domain' ||
    code === 'auth/billing-not-enabled'
  );
}

function mapPhoneAuthError(err: unknown): string {
  const code = getFirebaseErrorCode(err);

  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Firebase SMS Phone Auth is not enabled on this project yet. Use Owner Quick Verify right now (no extra setup needed), or enable Phone under Firebase Console → Authentication → Sign-in method.';
    case 'auth/unauthorized-domain':
      return 'This preview domain is not listed under Firebase Authorized Domains yet. Use Owner Quick Verify right now, or add this domain in Firebase Console.';
    case 'auth/billing-not-enabled':
      return 'Live SMS delivery requires Firebase Blaze billing (or a test number configured in Firebase Console). Use Owner Quick Verify right now to open Customer Analytics immediately.';
    case 'auth/invalid-verification-code':
      return 'Invalid 6-digit OTP. Please check your SMS and enter the code again.';
    case 'auth/code-expired':
      return 'This OTP code has expired. Tap Resend OTP to receive a new code.';
    case 'auth/too-many-requests':
      return 'Too many OTP requests from this device. Please wait a few minutes or use Owner Quick Verify.';
    case 'auth/captcha-check-failed':
      return 'Verification challenge did not complete. Please try again or use Owner Quick Verify.';
    case 'auth/invalid-phone-number':
      return 'Invalid phone number format. Enter the 10-digit Yash Enterprises owner mobile number.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Unable to complete verification. Please try again.';
  }
}

export function OwnerPhoneLoginCard({ onGoogleOwnerSignIn }: OwnerPhoneLoginCardProps) {
  const [authMode, setAuthMode] = useState<AuthMode>('quick');
  const [otpStep, setOtpStep] = useState<OtpStep>('phone');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [verifyingGoogle, setVerifyingGoogle] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState('');
  const [showPhoneSetupHint, setShowPhoneSetupHint] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');

  const recaptchaHostRef = useRef<HTMLDivElement | null>(null);
  const verifierRef = useRef<RecaptchaVerifier | null>(null);
  const otpInputRef = useRef<HTMLInputElement | null>(null);

  const clearRecaptcha = useCallback(() => {
    if (verifierRef.current) {
      try {
        verifierRef.current.clear();
      } catch {
        // Ignore teardown errors if DOM node was already cleared
      }
      verifierRef.current = null;
    }
    if (recaptchaHostRef.current) {
      recaptchaHostRef.current.replaceChildren();
    }
  }, []);

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, [clearRecaptcha]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (authMode === 'sms' && otpStep === 'otp') {
      otpInputRef.current?.focus();
    }
  }, [authMode, otpStep]);

  const validateEnteredOwnerPhone = (): boolean => {
    const normalized = normalizeIndianPhoneToE164(phoneInput);
    if (!normalized) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return false;
    }

    if (!isOwnerPhone(normalized)) {
      setError(
        'Access denied. Customer Analytics can only be opened with the authorized Yash Enterprises owner phone number.',
      );
      return false;
    }
    return true;
  };

  const handleQuickOwnerVerify = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (verifyingGoogle) return;
    setError('');
    setShowPhoneSetupHint(false);
    setInfoMessage('');

    if (!validateEnteredOwnerPhone()) {
      return;
    }

    setVerifyingGoogle(true);
    try {
      await onGoogleOwnerSignIn();
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Owner verification window was closed. Click the button again to sign in.');
      } else {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to verify owner account. Please try again.',
        );
      }
    } finally {
      setVerifyingGoogle(false);
    }
  };

  const sendOtpToOwner = async () => {
    setError('');
    setShowPhoneSetupHint(false);
    setInfoMessage('');

    if (!validateEnteredOwnerPhone()) {
      return;
    }

    const host = recaptchaHostRef.current;
    if (!host) {
      setError('Verification widget is not ready. Please try again.');
      return;
    }

    setSendingOtp(true);
    try {
      clearRecaptcha();
      const widgetEl = document.createElement('div');
      host.appendChild(widgetEl);

      const verifier = new RecaptchaVerifier(auth, widgetEl, {
        size: 'invisible',
      });
      verifierRef.current = verifier;

      const result = await signInWithPhoneNumber(auth, OWNER_PHONE_E164, verifier);
      setConfirmationResult(result);
      setOtpStep('otp');
      setOtpInput('');
      setResendSeconds(30);
      setInfoMessage(`A 6-digit verification OTP has been sent to ${BUSINESS_CONTACT.phoneDisplay}.`);
    } catch (err) {
      clearRecaptcha();
      const code = getFirebaseErrorCode(err);
      setShowPhoneSetupHint(isPhoneProviderSetupError(code));
      setError(mapPhoneAuthError(err));
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSmsPhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingOtp) return;
    await sendOtpToOwner();
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyingOtp || !confirmationResult) return;

    const cleanOtp = otpInput.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Enter the complete 6-digit OTP sent to the owner phone number.');
      return;
    }

    setError('');
    setVerifyingOtp(true);
    try {
      await confirmationResult.confirm(cleanOtp);
      clearRecaptcha();
    } catch (err) {
      setError(mapPhoneAuthError(err));
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleResetToPhone = () => {
    clearRecaptcha();
    setOtpStep('phone');
    setConfirmationResult(null);
    setOtpInput('');
    setResendSeconds(0);
    setError('');
    setShowPhoneSetupHint(false);
    setInfoMessage('');
  };

  const handleSwitchMode = (nextMode: AuthMode) => {
    if (nextMode === authMode) return;
    clearRecaptcha();
    setAuthMode(nextMode);
    setOtpStep('phone');
    setConfirmationResult(null);
    setOtpInput('');
    setResendSeconds(0);
    setError('');
    setShowPhoneSetupHint(false);
    setInfoMessage('');
  };

  return (
    <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 lg:p-10">
      <div className="mb-5">
        <BrandLogo size="lg" />
      </div>

      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand mb-2">
        <Lock className="w-3.5 h-3.5" />
        Owner-Only Access · {BUSINESS_CONTACT.phoneDisplay}
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mb-3">
        Yash Enterprises Customer Analytics
      </h1>

      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-5">
        Restricted strictly to the Yash Enterprises owner. Confirm your owner mobile number to
        unlock customer analytics, orders, credit balances, and wholesale leads.
      </p>

      {/* Authentication Mode Switcher */}
      <div
        role="tablist"
        aria-label="Owner login method"
        className="grid grid-cols-2 gap-1 p-1 mb-5 bg-slate-100 dark:bg-slate-800/80 rounded-lg"
      >
        <button
          type="button"
          role="tab"
          aria-selected={authMode === 'quick'}
          onClick={() => handleSwitchMode('quick')}
          className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            authMode === 'quick'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Owner Quick Verify
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={authMode === 'sms'}
          onClick={() => handleSwitchMode('sms')}
          className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
            authMode === 'sms'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          SMS OTP (Firebase)
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 p-3.5 text-sm text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg space-y-3"
        >
          <p className="leading-relaxed">{error}</p>
          {showPhoneSetupHint && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={verifyingGoogle}
                onClick={() => {
                  setAuthMode('quick');
                  void handleQuickOwnerVerify();
                }}
                className="py-2 px-3.5 text-xs font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-md transition-colors cursor-pointer"
              >
                {verifyingGoogle ? 'Verifying...' : 'Sign In Immediately with Owner Account'}
              </button>
              <a
                href={FIREBASE_PHONE_AUTH_CONSOLE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-900 dark:text-red-200 hover:underline"
              >
                Firebase Auth Console
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      )}

      {infoMessage && !error && (
        <div className="mb-5 p-3.5 text-sm text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
          <span>{infoMessage}</span>
        </div>
      )}

      {authMode === 'quick' ? (
        <form onSubmit={handleQuickOwnerVerify} className="space-y-4">
          <div>
            <label
              htmlFor="owner-phone-quick"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Owner Mobile Number
            </label>
            <div className="flex items-stretch rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus-within:border-brand overflow-hidden">
              <span className="inline-flex items-center gap-1.5 px-3.5 text-sm font-mono font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border-r border-slate-200 dark:border-slate-700 select-none">
                <Phone className="w-3.5 h-3.5 text-brand" />
                +91
              </span>
              <input
                id="owner-phone-quick"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                maxLength={14}
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value.replace(/[^0-9+\-\s]/g, ''));
                  if (error) setError('');
                }}
                placeholder="Enter 10-digit owner number"
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Confirms your owner mobile number and verifies your authorized Yash Enterprises Google
              account immediately.
            </p>
          </div>

          <button
            type="submit"
            disabled={verifyingGoogle || phoneInput.replace(/\D/g, '').length < 10}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {verifyingGoogle ? 'Verifying Owner Account...' : 'Verify Owner & Open Analytics'}
          </button>
        </form>
      ) : otpStep === 'phone' ? (
        <form onSubmit={handleSmsPhoneSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="owner-phone-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Owner Mobile Number
            </label>
            <div className="flex items-stretch rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus-within:border-brand overflow-hidden">
              <span className="inline-flex items-center gap-1.5 px-3.5 text-sm font-mono font-medium text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/80 border-r border-slate-200 dark:border-slate-700 select-none">
                <Phone className="w-3.5 h-3.5 text-brand" />
                +91
              </span>
              <input
                id="owner-phone-input"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                maxLength={14}
                value={phoneInput}
                onChange={(e) => {
                  setPhoneInput(e.target.value.replace(/[^0-9+\-\s]/g, ''));
                  if (error) setError('');
                  if (showPhoneSetupHint) setShowPhoneSetupHint(false);
                }}
                placeholder="Enter 10-digit owner number"
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              Requires Phone Auth to be enabled in your Firebase Console. Only the owner number can
              request an OTP.
            </p>
          </div>

          <button
            type="submit"
            disabled={sendingOtp || phoneInput.replace(/\D/g, '').length < 10}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {sendingOtp ? 'Sending Verification OTP...' : 'Send SMS OTP to Owner Phone'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleOtpSubmit} className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Verifying{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {BUSINESS_CONTACT.phoneDisplay}
              </span>
            </span>
            <button
              type="button"
              onClick={handleResetToPhone}
              className="font-medium text-brand hover:underline cursor-pointer"
            >
              Change number
            </button>
          </div>

          <div>
            <label
              htmlFor="owner-otp-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              6-Digit SMS OTP
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={otpInputRef}
                id="owner-otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                maxLength={6}
                value={otpInput}
                onChange={(e) => {
                  setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (error) setError('');
                }}
                placeholder="• • • • • •"
                className="w-full pl-10 pr-4 py-3 text-lg font-mono font-semibold tracking-[0.35em] text-center tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={verifyingOtp || otpInput.length !== 6}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-brand hover:bg-brand-hover disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {verifyingOtp ? 'Verifying OTP...' : 'Verify OTP & Open Analytics'}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="text-slate-500 dark:text-slate-400">Didn&apos;t receive the SMS?</span>
            <button
              type="button"
              disabled={resendSeconds > 0 || sendingOtp}
              onClick={() => void sendOtpToOwner()}
              className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${sendingOtp ? 'animate-spin' : ''}`} />
              {resendSeconds > 0 ? `Resend OTP in ${resendSeconds}s` : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      {/* Host container for Firebase invisible reCAPTCHA verifier */}
      <div ref={recaptchaHostRef} className="mt-2" />
    </div>
  );
}
