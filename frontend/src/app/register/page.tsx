'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, ArrowRight, GraduationCap, Compass, Check } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { UserRole } from '@/lib/types';
import { cn } from '@/lib/utils';

function RegisterFormContent() {
  const { register } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/dashboard';

  const [role, setRole] = useState<UserRole>('STUDENT');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [headline, setHeadline] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasMinLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const strengthScore = [hasMinLen, hasLetter, hasNumber].filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!hasMinLen || !hasLetter || !hasNumber) {
      setError('Password must be at least 8 characters and include a letter and a number.');
      return;
    }

    setSubmitting(true);
    try {
      const skills = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12);

      const user = await register({
        email,
        password,
        fullName,
        role,
        headline,
        skills,
      });

      pushToast({
        title: 'Account created',
        description: `Signed up as ${user.role.toLowerCase()}.`,
        variant: 'success',
      });
      router.push(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto flex w-full max-w-lg flex-col justify-center px-4 py-10 sm:px-6"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Create your account</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Choose your role to start hosting or joining 1-on-1 coding sessions.
        </p>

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

          {/* Animated Role Selector */}
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-2">I am joining as a</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                id="role-select-student"
                type="button"
                onClick={() => setRole('STUDENT')}
                className="relative flex flex-col items-start rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:bg-slate-50/50"
              >
                {role === 'STUDENT' && (
                  <motion.div
                    layoutId="auth-role-highlight"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-xl border-2 border-teal-600 bg-teal-50/60"
                  />
                )}
                <div className="relative z-10">
                  <GraduationCap
                    className={cn(
                      'h-5 w-5',
                      role === 'STUDENT' ? 'text-teal-700' : 'text-slate-500'
                    )}
                  />
                  <span className="mt-2 block text-sm font-bold text-slate-900">Student</span>
                  <span className="block text-xs text-slate-500">Join mentor sessions via link</span>
                </div>
              </button>

              <button
                id="role-select-mentor"
                type="button"
                onClick={() => setRole('MENTOR')}
                className="relative flex flex-col items-start rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:bg-slate-50/50"
              >
                {role === 'MENTOR' && (
                  <motion.div
                    layoutId="auth-role-highlight"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-xl border-2 border-blue-600 bg-blue-50/60"
                  />
                )}
                <div className="relative z-10">
                  <Compass
                    className={cn('h-5 w-5', role === 'MENTOR' ? 'text-blue-700' : 'text-slate-500')}
                  />
                  <span className="mt-2 block text-sm font-bold text-slate-900">Mentor</span>
                  <span className="block text-xs text-slate-500">Create & lead 1-on-1 rooms</span>
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="register-fullname" className="block text-sm font-medium text-slate-700">
                Full name
              </label>
              <input
                id="register-fullname"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div>
              <label htmlFor="register-email" className="block text-sm font-medium text-slate-700">
                Email address
              </label>
              <input
                id="register-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="register-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 chars with a letter & number"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            {/* Animated password strength indicator */}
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
            <label htmlFor="register-headline" className="block text-sm font-medium text-slate-700">
              Headline (Optional)
            </label>
            <input
              id="register-headline"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={
                role === 'MENTOR'
                  ? 'e.g. Senior Backend Engineer · Node.js & PostgreSQL'
                  : 'e.g. CS Undergrad · Learning React & TypeScript'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <div>
            <label htmlFor="register-skills" className="block text-sm font-medium text-slate-700">
              Focus Skills (comma-separated, optional)
            </label>
            <input
              id="register-skills"
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="TypeScript, React, Python, SQL"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
          </div>

          <motion.button
            id="register-submit-btn"
            type="submit"
            disabled={submitting}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 transition-colors"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Create Account
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </motion.button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            href={`/login${redirectTo !== '/dashboard' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`}
            className="font-semibold text-teal-700 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </motion.div>
  );
}

export default function RegisterPage() {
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
          <RegisterFormContent />
        </Suspense>
      </main>
    </div>
  );
}
