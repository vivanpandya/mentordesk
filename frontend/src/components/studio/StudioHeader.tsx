'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  History,
  Play,
  Plus,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { RoleBadge, SessionStatusBadge } from '@/components/StatusBadge';
import { RoomParticipant, SessionRecord, UserRole } from '@/lib/types';
import { buildInviteUrl, cn, formatCountdown } from '@/lib/utils';

interface StudioHeaderProps {
  session: SessionRecord;
  currentUserId: string;
  currentUserRole: UserRole;
  socketConnected: boolean;
  participants: RoomParticipant[];
  snapshotsCount: number;
  onCopyInvite: () => void;
  inviteCopied: boolean;
  onStartSession: () => void;
  onExtendSession: () => void;
  onEndSession: () => void;
  onToggleSnapshots: () => void;
  actionBusy: boolean;
}

export function StudioHeader({
  session,
  currentUserId,
  currentUserRole,
  socketConnected,
  participants,
  snapshotsCount,
  onCopyInvite,
  inviteCopied,
  onStartSession,
  onExtendSession,
  onEndSession,
  onToggleSnapshots,
  actionBusy,
}: StudioHeaderProps) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (session.status !== 'ACTIVE' || !session.expiresAt) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [session.status, session.expiresAt]);

  const countdown = formatCountdown(session.expiresAt);
  const peerOnline = participants.find((p) => p.userId !== currentUserId);
  const isEnded = session.status === 'ENDED' || session.status === 'EXPIRED';

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#151820] px-4 py-2.5 text-slate-100">
      <div className="flex items-center gap-3 min-w-0">
        <Link
          id="studio-back-dashboard"
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sessions</span>
        </Link>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold text-white truncate max-w-[200px] sm:max-w-xs">
              {session.title}
            </h1>
            <SessionStatusBadge status={session.status} dark />
          </div>
          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
            <span className="font-mono text-slate-300">{session.inviteCode}</span>
            <span>·</span>
            <button
              id="studio-copy-invite-btn"
              type="button"
              onClick={onCopyInvite}
              title={buildInviteUrl(session.inviteCode)}
              className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-medium"
            >
              {inviteCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {inviteCopied ? 'Copied link' : 'Copy invite'}
            </button>
          </div>
        </div>
      </div>

      {/* Live Sync, Peer Presence & Countdown */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium',
            socketConnected
              ? 'border-emerald-800/70 bg-emerald-950/50 text-emerald-300'
              : 'border-amber-800/70 bg-amber-950/50 text-amber-300'
          )}
        >
          {socketConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          <span>{socketConnected ? 'Synced' : 'Reconnecting'}</span>
        </div>

        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium',
            peerOnline
              ? 'border-slate-700 bg-slate-800/80 text-slate-200'
              : 'border-slate-800 bg-slate-900 text-slate-400'
          )}
        >
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              peerOnline ? 'bg-emerald-400' : 'bg-slate-600'
            )}
          />
          <span>
            {peerOnline
              ? `${peerOnline.fullName} (${peerOnline.role === 'MENTOR' ? 'Mentor' : 'Student'})`
              : currentUserRole === 'MENTOR'
              ? 'Waiting for student'
              : 'Waiting for mentor'}
          </span>
        </div>

        {session.status === 'ACTIVE' && session.expiresAt && (
          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold',
              countdown.isUrgent
                ? 'border-amber-700 bg-amber-950/60 text-amber-300'
                : 'border-slate-700 bg-slate-800/80 text-slate-200'
            )}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{countdown.label}</span>
          </div>
        )}
      </div>

      {/* Mentor / Snapshot Controls */}
      <div className="flex items-center gap-2">
        <RoleBadge role={currentUserRole} />

        <button
          id="toggle-snapshots-btn"
          type="button"
          onClick={onToggleSnapshots}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors"
        >
          <History className="h-3.5 w-3.5 text-teal-400" />
          <span className="hidden sm:inline">Snapshots</span>
          <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-mono">
            {snapshotsCount}
          </span>
        </button>

        {currentUserRole === 'MENTOR' && !isEnded && (
          <>
            {session.status === 'SCHEDULED' ? (
              <button
                id="studio-start-session-btn"
                type="button"
                disabled={actionBusy}
                onClick={onStartSession}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Start
              </button>
            ) : (
              <button
                id="studio-extend-session-btn"
                type="button"
                disabled={actionBusy}
                onClick={onExtendSession}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                title="Extend session by 15 minutes"
              >
                <Plus className="h-3.5 w-3.5" />
                15m
              </button>
            )}

            <button
              id="studio-end-session-btn"
              type="button"
              disabled={actionBusy}
              onClick={onEndSession}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-50"
            >
              <Square className="h-3 w-3" />
              End
            </button>
          </>
        )}
      </div>
    </header>
  );
}
