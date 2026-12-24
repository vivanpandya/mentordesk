import { allowedOrigins, env } from '../config/env';

const normalizedOrigins = allowedOrigins.map((origin) => origin.replace(/\/+$/, ''));

/**
 * Evaluates whether an HTTP or Socket.io `Origin` header is permitted.
 * Wildcard entries (e.g. `https://*.vercel.app`) match valid DNS hostname labels only.
 */
export function isOriginAllowed(origin?: string): boolean {
  if (!origin) return true;

  if (env.NODE_ENV !== 'production') {
    return true;
  }

  const cleanOrigin = origin.replace(/\/+$/, '');
  return normalizedOrigins.some((allowed) => {
    if (allowed === '*') return true;
    if (allowed.includes('*')) {
      const escaped = allowed
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\\\*/g, '[a-zA-Z0-9.-]+');
      return new RegExp(`^${escaped}$`).test(cleanOrigin);
    }
    return allowed === cleanOrigin;
  });
}
