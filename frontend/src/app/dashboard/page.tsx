'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Plus,
  Copy,
  Check,
  ArrowUpRight,
  Play,
  Square,
  Trash2,
  Loader2,
  KeyRound,
  MessageSquare,
  History,
  Clock,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/ToastProvider';
import { CreateSessionModal } from '@/components/CreateSessionModal';
import { AvatarBadge } from '@/components/AvatarBadge';
import { RoleBadge, SessionStatusBadge } from '@/components/StatusBadge';
import { sessionApi } from '@/lib/api';
import { SessionRecord } from '@/lib/types';
import { buildInviteUrl, cn, formatDateTime } from '@/lib/utils';

type FilterTab = 'ALL' | 'ACTIVE' | 'SCHEDULED' | 'ENDED';

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { pushToast } = useToast();
  const router = useRouter();

  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [joiningCode, setJoiningCode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/dashboard');
      return;
    }
    if (!user) return;

    let cancelled = false;
    async function load() {
      try {
        const res = await sessionApi.list();
        if (!cancelled) setSessions(res.sessions);
      } catch (err) {
        if (!cancelled) {
          pushToast({
            title: 'Could not load sessions',
            description: err instanceof Error ? err.message : 'Please try again.',
            variant: 'error',
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, router, pushToast]);

  const counts = useMemo(() => {
    const active = sessions.filter((s) => s.status === 'ACTIVE').length;
    const scheduled = sessions.filter((s) => s.status === 'SCHEDULED').length;
    const ended = sessions.filter((s) => s.status === 'ENDED' || s.status === 'EXPIRED').length;
    return { total: sessions.length, active, scheduled, ended };
  }, [sessions]);

  const visibleSessions = useMemo(() => {
    if (filter === 'ALL') return sessions;
    if (filter === 'ENDED') {
      return sessions.filter((s) => s.status === 'ENDED' || s.status === 'EXPIRED');
    }
    return sessions.filter((s) => s.status === filter);
  }, [sessions, filter]);

  const handleCopyInvite = async (session: SessionRecord) => {
    const url = buildInviteUrl(session.inviteCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(session.id);
      pushToast({
        title: 'Invite link copied',
        description: `Share ${url} with your student.`,
        variant: 'success',
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      pushToast({
        title: 'Copy link manually',
        description: url,
        variant: 'info',
      });
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteInput.trim()) return;
    setJoiningCode(true);
    try {
      const res = await sessionApi.join(inviteInput.trim());
      pushToast({
        title: 'Joined session',
        description: res.session.title,
        variant: 'success',
      });
      router.push(`/session/${res.session.id}`);
    } catch (err) {
      pushToast({
        title: 'Unable to join session',
        description: err instanceof Error ? err.message : 'Check the invite code.',
        variant: 'error',
      });
    } finally {
      setJoiningCode(false);
    }
  };

  const handleStartAndEnter = async (session: SessionRecord) => {
    setBusySessionId(session.id);
    try {
      await sessionApi.start(session.id);
      router.push(`/session/${session.id}`);
    } catch (err) {
      pushToast({
        title: 'Failed to start session',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
      setBusySessionId(null);
    }
  };

  const handleEndSession = async (session: SessionRecord) => {
    setBusySessionId(session.id);
    try {
      const res = await sessionApi.end(session.id);
      setSessions((prev) => prev.map((s) => (s.id === session.id ? res.session : s)));
      pushToast({
        title: 'Session ended',
        description: 'Final snapshot saved for read-only review.',
        variant: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to end session',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    } finally {
      setBusySessionId(null);
    }
  };

  const handleDeleteSession = async (session: SessionRecord) => {
    setBusySessionId(session.id);
    try {
      await sessionApi.remove(session.id);
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      pushToast({
        title: 'Session deleted',
        variant: 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Try again.',
        variant: 'error',
      });
    } finally {
      setBusySessionId(null);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA]">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                Mentorship Sessions
              </h1>
              <RoleBadge role={user.role} />
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {user.role === 'MENTOR'
                ? 'Create private 1-on-1 rooms, copy invite links for students, and manage active sessions.'
                : 'Join your mentor’s room using an invite link or code, or review completed sessions.'}
            </p>
          </div>

          {user.role === 'MENTOR' ? (
            <motion.button
              id="create-session-btn"
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              New 1-on-1 Session
            </motion.button>
          ) : (
            <form onSubmit={handleJoinByCode} className="flex items-center gap-2">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="student-invite-input"
                  type="text"
                  value={inviteInput}
                  onChange={(e) => setInviteInput(e.target.value)}
                  placeholder="Enter invite code or URL"
                  className="w-64 rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
              <motion.button
                id="student-join-submit-btn"
                type="submit"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={joiningCode || !inviteInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50"
              >
                {joiningCode && <Loader2 className="h-4 w-4 animate-spin" />}
                Join
              </motion.button>
            </form>
          )}
        </motion.div>

        {/* Summary Metrics Row */}
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: 'Total Sessions', value: counts.total, color: 'text-slate-950' },
            { label: 'Active Live', value: counts.active, color: 'text-emerald-700' },
            { label: 'Scheduled', value: counts.scheduled, color: 'text-amber-700' },
            { label: 'Completed', value: counts.ended, color: 'text-slate-700' },
          ].map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              whileHover={{ y: -2 }}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-sm"
            >
              <p className="text-xs font-medium text-slate-500">{stat.label}</p>
              <motion.p
                key={stat.value}
                initial={{ opacity: 0.5, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className={cn('mt-1 text-2xl font-bold', stat.color)}
              >
                {stat.value}
              </motion.p>
            </motion.div>
          ))}
        </div>

        {/* Animated Filter Tabs */}
        <div className="mt-6 flex items-center gap-2 border-b border-slate-200 pb-3">
          {(['ALL', 'ACTIVE', 'SCHEDULED', 'ENDED'] as FilterTab[]).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={cn(
                  'relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                  active ? 'text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="dashboard-filter-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-slate-900"
                  />
                )}
                <span className="relative z-10">
                  {tab === 'ALL'
                    ? 'All'
                    : tab === 'ACTIVE'
                    ? 'Live'
                    : tab === 'SCHEDULED'
                    ? 'Scheduled'
                    : 'Completed'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sessions List */}
        {loading ? (
          <div className="mt-8 flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600" />
          </div>
        ) : visibleSessions.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"
          >
            <h2 className="text-base font-bold text-slate-900">No sessions in this view</h2>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              {user.role === 'MENTOR'
                ? 'Create a new 1-on-1 mentorship session to generate a private room and invite code.'
                : 'Ask your mentor for an invite code or link to join a live 1-on-1 session.'}
            </p>
          </motion.div>
        ) : (
          <motion.div layout className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {visibleSessions.map((session, idx) => {
                const peer = user.role === 'MENTOR' ? session.student : session.mentor;
                const isEnded = session.status === 'ENDED' || session.status === 'EXPIRED';
                const busy = busySessionId === session.id;

                return (
                  <motion.div
                    layout
                    key={session.id}
                    initial={{ opacity: 0, y: 14, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.3, delay: idx * 0.04 }}
                    whileHover={{ y: -3 }}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 hover:shadow-md transition-shadow"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <SessionStatusBadge status={session.status} />
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                              {session.language}
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                              <Clock className="h-3.5 w-3.5" />
                              {session.durationMinutes}m
                            </span>
                          </div>
                          <h2 className="mt-2.5 text-lg font-bold text-slate-950 truncate">
                            {session.title}
                          </h2>
                          {session.topic && (
                            <p className="mt-0.5 text-sm text-slate-600 line-clamp-2">
                              {session.topic}
                            </p>
                          )}
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="block font-mono text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                            {session.inviteCode}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5">
                          {peer ? (
                            <>
                              <AvatarBadge
                                name={peer.profile?.fullName || peer.email}
                                role={peer.role}
                                size="sm"
                              />
                              <div>
                                <p className="text-xs font-semibold text-slate-900">
                                  {peer.profile?.fullName || peer.email}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {peer.role === 'MENTOR' ? 'Mentor' : 'Enrolled Student'}
                                </p>
                              </div>
                            </>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Waiting for a student to join via invite link
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3.5 w-3.5" />
                            {session._count?.messages ?? 0}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <History className="h-3.5 w-3.5" />
                            {session._count?.codeSnapshots ?? 0}
                          </span>
                          <span>{formatDateTime(session.scheduledAt || session.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                      <div className="flex items-center gap-2">
                        {!isEnded && (
                          <button
                            type="button"
                            onClick={() => void handleCopyInvite(session)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {copiedId === session.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Copy Invite
                          </button>
                        )}

                        {user.role === 'MENTOR' && !isEnded && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleEndSession(session)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Square className="h-3 w-3" />
                            End
                          </button>
                        )}

                        {user.role === 'MENTOR' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteSession(session)}
                            className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2 py-1.5 text-xs text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                            aria-label={`Delete ${session.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {user.role === 'MENTOR' && session.status === 'SCHEDULED' ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleStartAndEnter(session)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                          Start & Enter Studio
                        </button>
                      ) : (
                        <Link
                          href={`/session/${session.id}`}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors',
                            isEnded
                              ? 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                              : 'bg-teal-600 text-white hover:bg-teal-700'
                          )}
                        >
                          {isEnded ? 'Review Archive' : 'Enter Studio'}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </main>

      <CreateSessionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(created) => {
          setSessions((prev) => [created, ...prev]);
        }}
      />
    </div>
  );
}
