'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Clock, Code2, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { AvatarBadge } from '@/components/AvatarBadge';
import { SessionStatusBadge } from '@/components/StatusBadge';
import { sessionApi } from '@/lib/api';
import { SessionRecord } from '@/lib/types';

export default function JoinInvitePage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  const { inviteCode } = use(params);
  const { user, loading: authLoading } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();

  const [session, setSession] = useState<SessionRecord | null>(null);
  const [isMember, setIsMember] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !user) return;

    let cancelled = false;
    async function load() {
      try {
        const res = await sessionApi.get(inviteCode);
        if (cancelled) return;
        setSession(res.session);
        setIsMember(res.isMember);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load session invite');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, inviteCode]);

  const handleJoin = async () => {
    setJoining(true);
    try {
      const res = await sessionApi.join(inviteCode);
      pushToast({
        title: 'Entered 1-on-1 Session',
        description: res.session.title,
        variant: 'success',
      });
      router.push(`/session/${res.session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join session');
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      <Navbar />

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        {authLoading ? (
          <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
        ) : !user ? (
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
              <Code2 className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-950">
              Sign in to join session <span className="font-mono">{inviteCode}</span>
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              MentorDesk verifies participant identity so every 1-on-1 session remains strictly
              private between one mentor and one student.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href={`/login?redirect=${encodeURIComponent(`/join/${inviteCode}`)}`}
                className="w-full rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Sign in to Join
              </Link>
              <Link
                href={`/register?redirect=${encodeURIComponent(`/join/${inviteCode}`)}`}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Create Student Account
              </Link>
            </div>
          </div>
        ) : loading ? (
          <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
        ) : error ? (
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 shadow-sm text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-950">Cannot join this room</h1>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Back to Dashboard
            </Link>
          </div>
        ) : session ? (
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <div className="flex items-center justify-between">
              <SessionStatusBadge status={session.status} />
              <span className="font-mono text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
                {session.inviteCode}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold text-slate-950">{session.title}</h1>
            {session.topic && <p className="mt-1.5 text-sm text-slate-600">{session.topic}</p>}

            <div className="mt-5 flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
              <AvatarBadge
                name={session.mentor.profile?.fullName || session.mentor.email}
                role="MENTOR"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {session.mentor.profile?.fullName || session.mentor.email}
                </p>
                <p className="text-xs text-slate-500">
                  {session.mentor.profile?.headline || 'Session Mentor'}
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 px-3.5 py-2.5">
                <span className="text-slate-500 block">Language</span>
                <span className="mt-0.5 font-mono font-semibold text-slate-900 block">
                  {session.language}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 px-3.5 py-2.5">
                <span className="text-slate-500 block">Time Limit</span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-slate-900">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {session.durationMinutes} minutes
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 text-xs text-teal-900">
              <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0 mt-0.5" />
              <span>
                You will enter a private 1-on-1 studio with live Monaco code sync, WebRTC video
                calling, and persistent session chat.
              </span>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Link
                href="/dashboard"
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Dashboard
              </Link>
              <button
                id="confirm-join-session-btn"
                type="button"
                disabled={joining}
                onClick={() => void handleJoin()}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
              >
                {joining ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isMember ? 'Enter Studio' : 'Join 1-on-1 Session'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
