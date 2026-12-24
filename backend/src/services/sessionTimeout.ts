import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import { broadcastExpiredSessions } from '../socket';

/**
 * Polls for active time-bound sessions that have passed `expiresAt`, transitions them
 * to `EXPIRED`, and emits read-only lock notifications over Socket.io.
 */
export function startSessionTimeoutWorker(io: SocketIOServer) {
  const interval = setInterval(() => {
    void broadcastExpiredSessions(io).catch((err) => {
      console.error('Session timeout check error:', err);
    });
  }, env.SESSION_TIMEOUT_CHECK_MS);

  interval.unref();
  return interval;
}
