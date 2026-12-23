import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return 'Not scheduled';
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatCountdown(expiresAt: string | null): {
  label: string;
  remainingSeconds: number;
  isUrgent: boolean;
} {
  if (!expiresAt) {
    return { label: '--:--', remainingSeconds: 0, isUrgent: false };
  }
  const diffMs = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const label = hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;

  return {
    label,
    remainingSeconds: totalSeconds,
    isUrgent: totalSeconds > 0 && totalSeconds <= 300,
  };
}

export function buildInviteUrl(inviteCode: string): string {
  if (typeof window === 'undefined') return `/join/${inviteCode}`;
  return `${window.location.origin}/join/${inviteCode}`;
}

export const LANGUAGE_OPTIONS = [
  { id: 'typescript', label: 'TypeScript', runnable: true },
  { id: 'javascript', label: 'JavaScript', runnable: true },
  { id: 'python', label: 'Python', runnable: false },
  { id: 'java', label: 'Java', runnable: false },
  { id: 'cpp', label: 'C++', runnable: false },
  { id: 'go', label: 'Go', runnable: false },
  { id: 'sql', label: 'SQL', runnable: false },
  { id: 'html', label: 'HTML', runnable: false },
] as const;
