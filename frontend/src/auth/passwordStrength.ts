export interface PasswordStrengthReport {
  hasMinLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  score: number;
  isValid: boolean;
}

/**
 * Evaluates a candidate password against MentorDesk's baseline security requirements
 * (minimum 8 characters containing at least one letter and one digit).
 */
export function evaluatePasswordStrength(password: string): PasswordStrengthReport {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const score = [hasMinLength, hasLetter, hasNumber].filter(Boolean).length;

  return {
    hasMinLength,
    hasLetter,
    hasNumber,
    score,
    isValid: hasMinLength && hasLetter && hasNumber,
  };
}
