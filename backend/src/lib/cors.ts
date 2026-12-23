import { allowedOrigins, env } from '../config/env';

const normalizedOrigins = allowedOrigins.map((origin) => origin.replace(/\/+$/, ''));

export function isOriginAllowed(origin?: string): boolean {
  if (!origin) return true;

  // In local development / test, allow localhost, loopback, LAN, and remote IDE preview tunnels
  if (env.NODE_ENV !== 'production') {
    return true;
  }

  const cleanOrigin = origin.replace(/\/+$/, '');
  return normalizedOrigins.some((allowed) => {
    if (allowed === '*') return true;
    if (allowed.includes('*')) {
      const escaped = allowed
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\\\*/g, '.*');
      return new RegExp(`^${escaped}$`).test(cleanOrigin);
    }
    return allowed === cleanOrigin;
  });
}
