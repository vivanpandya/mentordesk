'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, CheckCircle2, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useToast } from '@/components/ToastProvider';
import { authApi } from '@/lib/api';
import { cn } from '@/lib/utils';

function ResetPasswordFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const { pushToast } = useToast();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const hasMinLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const strengthScore = [hasMinLen, hasLetter, hasNumber].filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!hasMinLen || !hasLetter || !hasNumber) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }
    if (!passwordsMatch) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, password });
      setSuccess(true);
      pushToast({
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
        variant: 'success',
      });
      window.setTimeout(() => {
        router.push('/login');
      }, 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-rose-200 bg-white p-7 shadow-sm text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-950">Invalid reset link</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            This password reset link is missing a security token. Request a fresh link to continue.
          </p>
          <Link
            href="/forgot-password"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Request New Reset Link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12 sm:px-6"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-slate-950">Choose new password</h1>
          <ShieldCheck className="h-5 w-5 text-teal-600" />
        </div>
        <p className="mt-1.5 text-sm text-slate-600">
          Set a strong password for your MentorDesk account.
        </p>

        {success ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6 space-y-4"
          >
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Password updated successfully</p>
                <p className="mt-1 text-xs text-emerald-800">
                  Redirecting you to the sign in page...
                </p>
              </div>
            </div>
            <Link
              href="/login"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Sign in now
              <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  role="alert"
                  className="overflow-hidden rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label htmlFor="reset-password" className="block text-sm font-medium text-slate-700">
                New password
              </label>
              <input
                id="reset-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 chars with a letter & number"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
              <div className="mt-2 space-y-1.5">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <motion.div
                    initial={false}
                    animate={{ width: `${(strengthScore / 3) * 100}%` }}
                    transition={{ duration: 0.25 }}
                    className={cn(
                      'h-full rounded-full',
                      strengthScore <= 1 && 'bg-rose-500',
                      strengthScore === 2 && 'bg-amber-500',
                      strengthScore === 3 && 'bg-emerald-500'
                    )}
                  />
                </div>
                <div className="flex flex-wrap gap-3 text-[11px]">
                  <span className={cn('inline-flex items-center gap-1', hasMinLen ? 'text-emerald-700' : 'text-slate-400')}>
                    <Check className="h-3 w-3" /> 8+ chars
                  </span>
                  <span className={cn('inline-flex items-center gap-1', hasLetter ? 'text-emerald-700' : 'text-slate-400')}>
                    <Check className="h-3 w-3" /> 1 letter
                  </span>
                  <span className={cn('inline-flex items-center gap-1', hasNumber ? 'text-emerald-700' : 'text-slate-400')}>
                    <Check className="h-3 w-3" /> 1 number
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-slate-700">
                Confirm new password
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your new password"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <motion.button
              id="reset-submit-btn"
              type="submit"
              disabled={submitting}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </motion.button>
          </form>
        )}
      </div>
    </motion.div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      <Navbar />
      <main className="flex-1 flex items-center">
        <Suspense
          fallback={
            <div className="mx-auto flex items-center justify-center p-12">
              <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
            </div>
          }
        >
          <ResetPasswordFormContent />
        </Suspense>
      </main>
    </div>
  );
}
