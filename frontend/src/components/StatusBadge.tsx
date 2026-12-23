'use client';

import { SessionStatus, UserRole } from '@/lib/types';
import { cn } from '@/lib/utils';

export function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase border',
        role === 'MENTOR'
          ? 'bg-blue-50 text-blue-700 border-blue-200'
          : 'bg-teal-50 text-teal-700 border-teal-200'
      )}
    >
      {role}
    </span>
  );
}

export function SessionStatusBadge({
  status,
  dark = false,
}: {
  status: SessionStatus;
  dark?: boolean;
}) {
  if (status === 'ACTIVE') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border',
          dark
            ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60'
            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Live
      </span>
    );
  }

  if (status === 'SCHEDULED') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border',
          dark
            ? 'bg-amber-950/60 text-amber-300 border-amber-700/60'
            : 'bg-amber-50 text-amber-700 border-amber-200'
        )}
      >
        Scheduled
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border',
        dark
          ? 'bg-slate-800 text-slate-300 border-slate-700'
          : 'bg-slate-100 text-slate-600 border-slate-200'
      )}
    >
      {status === 'EXPIRED' ? 'Timed Out' : 'Ended'}
    </span>
  );
}
