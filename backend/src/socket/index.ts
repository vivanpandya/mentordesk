import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { MessageType, SessionStatus } from '@prisma/client';
import { isOriginAllowed } from '../lib/cors';
import { prisma } from '../lib/prisma';
import { participantSelect, sessionInclude } from '../services/session.service';
import { SocketUser } from '../types';
import { authenticateSocketMiddleware } from './auth.socket';
import { createSocketRateGuard } from './rateGuard';
import { registerRoomHandlers } from './room.handlers';
import { registerWebRtcHandlers } from './webrtc.handlers';

export type { RoomParticipant, SocketUser } from '../types';
export { createSocketRateGuard } from './rateGuard';

/**
 * Initializes the authenticated Socket.io server responsible for collaborative coding,
 * session chat, presence updates, and 1-on-1 WebRTC signaling.
 */
export function createRealtimeServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    addTrailingSlash: false,
    maxHttpBufferSize: 256 * 1024,
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} not allowed by Socket.io CORS`));
      },
      credentials: true,
    },
    pingInterval: 20000,
    pingTimeout: 25000,
  });

  io.use(authenticateSocketMiddleware);

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as SocketUser;
    const joinedSessions = new Set<string>();
    const allowEvent = createSocketRateGuard();

    registerRoomHandlers({ io, socket, user, joinedSessions, allowEvent });
    registerWebRtcHandlers({ io, socket, user, joinedSessions });
  });

  io.of('/').adapter.on('error', (err) => {
    console.error('Socket adapter error:', err);
  });

  return io;
}

/**
 * Marks overdue active mentorship sessions as `EXPIRED` and broadcasts read-only transitions
 * to any connected studio peers.
 */
export async function broadcastExpiredSessions(io: SocketIOServer) {
  const now = new Date();
  const overdue = await prisma.session.findMany({
    where: {
      status: SessionStatus.ACTIVE,
      expiresAt: { lte: now },
    },
    select: { id: true },
  });

  for (const item of overdue) {
    const updated = await prisma.session.update({
      where: { id: item.id },
      data: { status: SessionStatus.EXPIRED, endedAt: now },
      include: sessionInclude,
    });

    const sysMsg = await prisma.message.create({
      data: {
        sessionId: item.id,
        senderId: null,
        type: MessageType.SYSTEM,
        content: 'Session time limit reached. Room transitioned to read-only review.',
      },
      include: { sender: { select: participantSelect } },
    });

    io.to(`session:${item.id}`).emit('session:timeout', { session: updated });
    io.to(`session:${item.id}`).emit('session:updated', { session: updated });
    io.to(`session:${item.id}`).emit('chat:new', { message: sysMsg });
  }
}
