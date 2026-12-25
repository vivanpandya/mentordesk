import { Server as SocketIOServer } from 'socket.io';
import { broadcastExpiredSessions } from '../socket';

/**
 * Periodically scans for expired active sessions and transitions connected studios
 * into read-only review mode without leaking overlapping timers on shutdown.
 */
export function startSessionTimeoutWorker(io: SocketIOServer, intervalMs = 15_000) {
  const timer = setInterval(() => {
    void broadcastExpiredSessions(io).catch((err) => {
      console.error('Session timeout sweep failed:', err);
    });
  }, intervalMs);

  return () => clearInterval(timer);
}
