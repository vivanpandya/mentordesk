import { io, Socket } from 'socket.io-client';
import { getStoredToken } from './api';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? '';

export function createSessionSocket(tokenOverride?: string): Socket {
  const token = tokenOverride ?? getStoredToken();
  const isSameOrigin = SOCKET_URL === '';
  return io(SOCKET_URL || undefined, {
    auth: { token },
    // Same-origin Next.js rewrites proxy HTTP long-polling reliably without failed WS upgrade errors;
    // Direct backend deployments (e.g. Vercel -> Render) upgrade directly to WebSockets.
    transports: isSameOrigin ? ['polling'] : ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 12,
    reconnectionDelay: 800,
    reconnectionDelayMax: 4000,
  });
}
