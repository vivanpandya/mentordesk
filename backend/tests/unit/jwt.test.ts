import { describe, expect, it } from 'vitest';
import { signAuthToken, verifyAuthToken } from '../../src/lib/jwt';

describe('JWT Authentication Helpers (Unit)', () => {
  it('signs and verifies mentor and student token payloads', () => {
    const token = signAuthToken({
      sub: 'user-123',
      email: 'mentor@mentordesk.dev',
      role: 'MENTOR',
      fullName: 'Grace Hopper',
    });

    const decoded = verifyAuthToken(token);
    expect(decoded.sub).toBe('user-123');
    expect(decoded.email).toBe('mentor@mentordesk.dev');
    expect(decoded.role).toBe('MENTOR');
    expect(decoded.fullName).toBe('Grace Hopper');
  });

  it('throws on tampered or malformed tokens', () => {
    const token = signAuthToken({
      sub: 'user-456',
      email: 'student@mentordesk.dev',
      role: 'STUDENT',
      fullName: 'Ada Lovelace',
    });

    const tampered = `${token.slice(0, -4)}zzzz`;
    expect(() => verifyAuthToken(tampered)).toThrow();
    expect(() => verifyAuthToken('not.a.jwt')).toThrow();
  });
});
