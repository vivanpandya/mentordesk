'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, ArrowRight, Sparkles } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';

function LoginFormContent() {
  const { login } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(targetEmail, targetPassword);
      pushToast({
        title: `Welcome back, ${user.profile?.fullName || user.email}`,
        description: `Signed in as ${user.role.toLowerCase()}.`,
        variant: 'success',
      });
      router.push(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Sign in to MentorDesk</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Access your 1-on-1 mentorship sessions, live editor, and chat history.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <button
            id="login-submit-btn"
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 transition-colors"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Sign in
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        {/* Demo Quick Login Section */}
        <div className="mt-6 border-t border-slate-100 pt-5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            Local Demo Accounts
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              id="demo-mentor-login-btn"
              type="button"
              disabled={submitting}
              onClick={() => void performLogin('mentor@mentordesk.dev', 'MentorDesk123!')}
              className="flex flex-col items-start rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2.5 text-left hover:bg-blue-50 transition-colors"
            >
              <span className="text-xs font-bold text-blue-800">Demo Mentor</span>
              <span className="text-[11px] text-blue-700/80 truncate w-full">
                mentor@mentordesk.dev
              </span>
            </button>
            <button
              id="demo-student-login-btn"
              type="button"
              disabled={submitting}
              onClick={() => void performLogin('student@mentordesk.dev', 'MentorDesk123!')}
              className="flex flex-col items-start rounded-xl border border-teal-200 bg-teal-50/60 px-3 py-2.5 text-left hover:bg-teal-50 transition-colors"
            >
              <span className="text-xs font-bold text-teal-800">Demo Student</span>
              <span className="text-[11px] text-teal-700/80 truncate w-full">
                student@mentordesk.dev
              </span>
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link
            href={`/register${redirectTo !== '/dashboard' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`}
            className="font-semibold text-teal-700 hover:underline"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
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
          <LoginFormContent />
        </Suspense>
      </main>
    </div>
  );
}
