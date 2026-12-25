/**
 * Fixed-window per-socket throttle guard preventing flooded realtime editor,
 * cursor, or chat events from starving active room peers.
 */
export function createSocketRateGuard() {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (key: string, maxRequests: number, windowMs: number): boolean => {
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (entry.count >= maxRequests) {
      return false;
    }
    entry.count += 1;
    return true;
  };
}
