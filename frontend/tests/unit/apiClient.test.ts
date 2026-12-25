import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, getStoredToken, sessionApi, setStoredToken } from '@/lib/api';

describe('API Client, Token Persistence & Error Handling (Unit)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('persists and clears JWT access tokens in browser localStorage', () => {
    expect(getStoredToken()).toBeNull();
    setStoredToken('jwt-token-xyz');
    expect(getStoredToken()).toBe('jwt-token-xyz');
    setStoredToken(null);
    expect(getStoredToken()).toBeNull();
  });

  it('attaches Bearer Authorization headers and throws structured ApiError on failure', async () => {
    setStoredToken('secret-jwt');

    const mockFetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ sessions: [] }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const listRes = await sessionApi.list('ACTIVE');
    expect(listRes.sessions).toEqual([]);

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/sessions?status=ACTIVE');
    const headers = init.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer secret-jwt');

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ error: 'Invalid credentials', code: 'INVALID_CREDENTIALS' }),
    });

    await expect(
      authApi.login({ email: 'user@example.com', password: 'wrong' })
    ).rejects.toMatchObject({
      name: 'Error',
      message: 'Invalid credentials',
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });

    expect(new ApiError('Failed', 500, 'INTERNAL')).toBeInstanceOf(Error);
  });
});
