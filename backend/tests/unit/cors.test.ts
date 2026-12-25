import { describe, expect, it, vi } from 'vitest';

describe('CORS Origin Policy Validation (Unit)', () => {
  it('permits explicit whitelist and valid Vercel subdomains while blocking spoofed hostnames in production', async () => {
    vi.resetModules();
    vi.doMock('../../src/config/env', () => ({
      env: { NODE_ENV: 'production' },
      allowedOrigins: ['https://mentordesk-iota.vercel.app', 'https://*.vercel.app'],
    }));

    const { isOriginAllowed } = await import('../../src/lib/cors');

    expect(isOriginAllowed(undefined)).toBe(true);
    expect(isOriginAllowed('https://mentordesk-iota.vercel.app/')).toBe(true);
    expect(isOriginAllowed('https://preview-branch-123.vercel.app')).toBe(true);

    // Prevent subdomain suffix spoofing or untrusted hosts
    expect(isOriginAllowed('https://vercel.app.attacker.com')).toBe(false);
    expect(isOriginAllowed('https://evil.example.com')).toBe(false);
    expect(isOriginAllowed('http://mentordesk-iota.vercel.app')).toBe(false);

    vi.doUnmock('../../src/config/env');
    vi.resetModules();
  });
});
