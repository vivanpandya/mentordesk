import { describe, expect, it } from 'vitest';
import { getIceServers } from '@/lib/ice';

describe('WebRTC ICE Server Parser (Unit)', () => {
  it('parses custom STUN/TURN JSON array when valid', () => {
    const raw = JSON.stringify([
      { urls: 'stun:stun.example.org:3478' },
      { urls: 'turn:turn.example.org:3478', username: 'u', credential: 'p' },
    ]);

    const parsed = getIceServers(raw);
    expect(parsed).toHaveLength(2);
    expect(parsed[1].username).toBe('u');
  });

  it('falls back to Google STUN servers on missing, empty, or malformed JSON', () => {
    const expectedFallback = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ];

    expect(getIceServers(undefined)).toEqual(expectedFallback);
    expect(getIceServers('[]')).toEqual(expectedFallback);
    expect(getIceServers('{malformed-json')).toEqual(expectedFallback);
  });
});
