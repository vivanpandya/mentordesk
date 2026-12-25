import { describe, expect, it } from 'vitest';
import {
  createSessionSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
} from '../../src/lib/validators';

describe('Zod Payload Validators (Unit)', () => {
  it('validates and normalizes registration emails and rejects weak passwords', () => {
    const parsed = registerSchema.parse({
      email: '  Mentor@Example.COM ',
      password: 'Password123!',
      fullName: '  Ada Lovelace ',
      role: 'MENTOR',
    });

    expect(parsed.email).toBe('mentor@example.com');
    expect(parsed.fullName).toBe('Ada Lovelace');

    expect(() =>
      registerSchema.parse({
        email: 'bad@example.com',
        password: 'LettersOnlyPassword',
        fullName: 'Test User',
        role: 'STUDENT',
      })
    ).toThrow();
  });

  it('rejects non-HTTP(S) GitHub URLs while permitting blank GitHub field', () => {
    expect(
      profileUpdateSchema.parse({
        fullName: 'Linus Torvalds',
        githubUrl: '',
      }).githubUrl
    ).toBe('');

    expect(() =>
      profileUpdateSchema.parse({
        fullName: 'Linus Torvalds',
        githubUrl: 'javascript:alert(1)',
      })
    ).toThrow();
  });

  it('bounds session duration between 15 and 180 minutes and enforces token length on reset', () => {
    const session = createSessionSchema.parse({
      title: 'System Design Review',
      language: 'typescript',
      durationMinutes: '60',
    });
    expect(session.durationMinutes).toBe(60);

    expect(() =>
      createSessionSchema.parse({
        title: 'Too Long',
        durationMinutes: 600,
      })
    ).toThrow();

    expect(() =>
      resetPasswordSchema.parse({
        token: 'short',
        password: 'Password123!',
      })
    ).toThrow();
  });
});
