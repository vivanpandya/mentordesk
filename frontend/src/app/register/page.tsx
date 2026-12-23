'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, ArrowRight, GraduationCap, Compass } from 'lucide-react';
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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
    <div className="mx-auto flex w-full max-w-lg flex-col justify-center px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">Create your account</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Choose your role to start hosting or joining 1-on-1 coding sessions.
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

          {/* Role Selector */}
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-2">I am joining as a</span>
            <div className="grid grid-cols-2 gap-3">
              <button
                id="role-select-student"
                type="button"
                onClick={() => setRole('STUDENT')}
                className={cn(
                  'flex flex-col items-start rounded-xl border p-3.5 text-left transition-all',
                  role === 'STUDENT'
                    ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-600/15'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                <GraduationCap
                  className={cn(
                    'h-5 w-5',
                    role === 'STUDENT' ? 'text-teal-700' : 'text-slate-500'
                  )}
                />
                <span className="mt-2 text-sm font-bold text-slate-900">Student</span>
                <span className="text-xs text-slate-500">Join mentor sessions via link</span>
              </button>

              <button
                id="role-select-mentor"
                type="button"
                onClick={() => setRole('MENTOR')}
                className={cn(
                  'flex flex-col items-start rounded-xl border p-3.5 text-left transition-all',
                  role === 'MENTOR'
                    ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/15'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                )}
              >
                <Compass
                  className={cn('h-5 w-5', role === 'MENTOR' ? 'text-blue-700' : 'text-slate-500')}
                />
                <span className="mt-2 text-sm font-bold text-slate-900">Mentor</span>
                <span className="text-xs text-slate-500">Create & lead 1-on-1 rooms</span>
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
              Password (min 8 characters)
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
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

          <button
            id="register-submit-btn"
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60 transition-colors"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Create Account
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>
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
    </div>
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
