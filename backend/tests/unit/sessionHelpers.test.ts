import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSessionMember, normalizeInviteCode } from '../../src/services/session.service';
import { createSocketRateGuard } from '../../src/socket/rateGuard';

describe('Session & Socket Pure Helpers (Unit)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('normalizes full invite URLs, query parameters, and mixed case invite codes', () => {
    expect(normalizeInviteCode('MD-ABC123')).toBe('md-abc123');
    expect(normalizeInviteCode('https://mentordesk.vercel.app/join/Md-F9E8D7?ref=email')).toBe(
      'md-f9e8d7'
    );
    expect(normalizeInviteCode('  /join/md-112233/  ')).toBe('md-112233');
  });

  it('accurately identifies 1-on-1 session membership boundaries', () => {
    const room = { mentorId: 'mentor-1', studentId: 'student-1' };
    expect(isSessionMember(room, 'mentor-1')).toBe(true);
    expect(isSessionMember(room, 'student-1')).toBe(true);
    expect(isSessionMember(room, 'intruder-2')).toBe(false);
    expect(isSessionMember({ mentorId: 'mentor-1', studentId: null }, 'student-1')).toBe(false);
  });

  it('enforces per-event socket sliding quota and resets after window elapses', () => {
    vi.useFakeTimers();
    const allowEvent = createSocketRateGuard();

    expect(allowEvent('chat:send', 2, 1000)).toBe(true);
    expect(allowEvent('chat:send', 2, 1000)).toBe(true);
    expect(allowEvent('chat:send', 2, 1000)).toBe(false);

    // Different event channel remains unaffected
    expect(allowEvent('cursor:change', 2, 1000)).toBe(true);

    vi.advanceTimersByTime(1100);
    expect(allowEvent('chat:send', 2, 1000)).toBe(true);
  });
});
