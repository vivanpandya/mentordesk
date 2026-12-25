const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Parses custom STUN/TURN configuration from `NEXT_PUBLIC_ICE_SERVERS` JSON,
 * falling back to standard Google STUN endpoints if unset or invalid.
 */
export function getIceServers(rawJson = process.env.NEXT_PUBLIC_ICE_SERVERS): RTCIceServer[] {
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // Ignore invalid JSON and use safe public STUN defaults.
    }
  }
  return DEFAULT_ICE_SERVERS;
}
