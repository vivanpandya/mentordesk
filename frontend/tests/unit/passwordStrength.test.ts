import { describe, expect, it } from 'vitest';
import { evaluatePasswordStrength } from '@/auth/passwordStrength';

describe('Password Strength Evaluator (Unit)', () => {
  it('flags missing length, letters, or numbers accurately', () => {
    expect(evaluatePasswordStrength('')).toEqual({
      hasMinLength: false,
      hasLetter: false,
      hasNumber: false,
      score: 0,
      isValid: false,
    });

    expect(evaluatePasswordStrength('OnlyLettersPass').isValid).toBe(false);
    expect(evaluatePasswordStrength('1234567890').isValid).toBe(false);
    expect(evaluatePasswordStrength('Pass1').isValid).toBe(false);
  });

  it('validates compliant passwords with full score of 3', () => {
    expect(evaluatePasswordStrength('MentorDesk2026!')).toEqual({
      hasMinLength: true,
      hasLetter: true,
      hasNumber: true,
      score: 3,
      isValid: true,
    });
  });
});
