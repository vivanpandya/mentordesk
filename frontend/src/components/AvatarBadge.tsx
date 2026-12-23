'use client';

import { UserRole } from '@/lib/types';
import { cn, getInitials } from '@/lib/utils';

export function AvatarBadge({
  name,
  role,
  size = 'md',
}: {
  name: string;
  role?: UserRole;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials = getInitials(name);
  return (
    <div
      className={cn(
        'inline-flex items-center justify-center rounded-full font-semibold select-none shrink-0 border',
        size === 'sm' && 'h-7 w-7 text-[11px]',
        size === 'md' && 'h-9 w-9 text-xs',
        size === 'lg' && 'h-12 w-12 text-sm',
        role === 'MENTOR'
          ? 'bg-blue-50 text-blue-700 border-blue-200'
          : 'bg-teal-50 text-teal-700 border-teal-200'
      )}
      aria-label={name}
    >
      {initials}
    </div>
  );
}
