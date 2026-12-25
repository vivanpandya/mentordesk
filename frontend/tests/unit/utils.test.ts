import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveSafeRedirectPath } from '@/auth/routeGuards';
import { buildInviteUrl, formatCountdown, getInitials } from '@/lib/utils';

describe('Frontend Formatting & Security Utilities (Unit)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('derives crisp two-letter initials across single, compound, and blank names', () => {
    expect(getInitials('Ada Lovelace')).toBe('AL');
    expect(getInitials('Grace Murray Hopper')).toBe('GH');
    expect(getInitials('Linus')).toBe('LI');
    expect(getInitials('   ')).toBe('MD');
  });

  it('formats live session countdowns and marks <=5 minute intervals urgent', () => {
    vi.useFakeTimers();
    const base = new Date('2026-12-25T12:00:00Z');
    vi.setSystemTime(base);

    expect(formatCountdown(null)).toEqual({
      label: '--:--',
      remainingSeconds: 0,
      isUrgent: false,
    });

    const urgentTarget = new Date(base.getTime() + 185_000).toISOString();
    expect(formatCountdown(urgentTarget)).toEqual({
      label: '03:05',
      remainingSeconds: 185,
      isUrgent: true,
    });

    const longTarget = new Date(base.getTime() + 3_725_000).toISOString();
    expect(formatCountdown(longTarget)).toEqual({
      label: '1:02:05',
      remainingSeconds: 3725,
      isUrgent: false,
    });
  });

  it('builds invite URLs relative to active browser origin', () => {
    expect(buildInviteUrl('md-abc123')).toMatch(/\/join\/md-abc123$/);
  });

  it('prevents open-redirect vulnerabilities on auth redirects', () => {
    expect(resolveSafeRedirectPath(null)).toBe('/dashboard');
    expect(resolveSafeRedirectPath('/join/md-abc123')).toBe('/join/md-abc123');
    expect(resolveSafeRedirectPath('https://evil.example.com')).toBe('/dashboard');
    expect(resolveSafeRedirectPath('//evil.example.com/phish')).toBe('/dashboard');
  });
});
