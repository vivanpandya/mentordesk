import { describe, expect, it } from 'vitest';
import { getStarterTemplate, SUPPORTED_LANGUAGES } from '../../src/lib/templates';

describe('Starter Code Templates Registry (Unit)', () => {
  it('provides non-empty starter code for every supported language', () => {
    expect(SUPPORTED_LANGUAGES.length).toBeGreaterThanOrEqual(8);
    for (const lang of SUPPORTED_LANGUAGES) {
      const code = getStarterTemplate(lang);
      expect(typeof code).toBe('string');
      expect(code.trim().length).toBeGreaterThan(20);
    }
  });

  it('falls back to TypeScript template for unrecognized language identifiers', () => {
    expect(getStarterTemplate('unknown-lang')).toBe(getStarterTemplate('typescript'));
  });
});
