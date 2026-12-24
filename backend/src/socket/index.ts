import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { MessageType, SessionStatus, UserRole } from '@prisma/client';
import { isOriginAllowed } from '../lib/cors';
import { verifyAuthToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { SUPPORTED_LANGUAGES } from '../lib/templates';
import { expireSessionIfNeeded, sessionInclude } from '../routes/session.routes';

const validLanguageSet = new Set<string>(SUPPORTED_LANGUAGES);

function createSocketRateGuard() {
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

export interface SocketUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
}

export interface RoomParticipant {
  socketId: string;
  userId: string;
  role: UserRole;
  fullName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  joinedAt: string;
}

interface PendingCodeWrite {
  code: string;
  language?: string;
  timer: NodeJS.Timeout;
}

const roomPresence = new Map<string, Map<string, RoomParticipant>>();
const pendingCodeWrites = new Map<string, PendingCodeWrite>();
const latestVersions = new Map<string, number>();
const lastJoinSystemNotice = new Map<string, number>();

function getPresenceList(sessionId: string) {
  const roomMap = roomPresence.get(sessionId);
  if (!roomMap) return [];
  // Deduplicate by userId (keeping latest socket state) so a refresh doesn't show duplicates
  const byUser = new Map<string, RoomParticipant>();
  for (const participant of roomMap.values()) {
    byUser.set(participant.userId, participant);
  }
  return Array.from(byUser.values());
}

async function flushPendingCodeWrite(sessionId: string) {
  const pending = pendingCodeWrites.get(sessionId);
  if (!pending) return;
  clearTimeout(pending.timer);
  pendingCodeWrites.delete(sessionId);
  try {
    await prisma.session.update({
      where: { id: sessionId },
      data: {
        currentCode: pending.code,
        ...(pending.language ? { language: pending.language } : {}),
      },
    });
  } catch (err) {
    console.error(`Failed flushing code write for session ${sessionId}:`, err);
  }
}

function scheduleCodePersist(sessionId: string, code: string, language?: string) {
  const existing = pendingCodeWrites.get(sessionId);
  if (existing) {
    clearTimeout(existing.timer);
  }
  const timer = setTimeout(() => {
    void flushPendingCodeWrite(sessionId);
  }, 400);

  pendingCodeWrites.set(sessionId, { code, language, timer });
}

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

  // Authenticate every socket connection via JWT
  io.use(async (socket, next) => {
    try {
      const authToken =
        (socket.handshake.auth?.token as string | undefined) ||
        (typeof socket.handshake.headers.authorization === 'string' &&
        socket.handshake.headers.authorization.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : undefined);

      if (!authToken) {
        next(new Error('Authentication token required'));
        return;
      }

      const payload = verifyAuthToken(authToken);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        include: { profile: true },
      });

      if (!user) {
        next(new Error('User not found'));
        return;
      }

      socket.data.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.profile?.fullName ?? user.email,
      } satisfies SocketUser;

      next();
    } catch {
      next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as SocketUser;
    const joinedSessions = new Set<string>();
    const allowEvent = createSocketRateGuard();

    const verifyMembership = async (sessionId: string) => {
      const found = await expireSessionIfNeeded(sessionId);
      if (!found) {
        throw new Error('Session not found');
      }
      if (found.mentorId !== user.id && found.studentId !== user.id) {
        throw new Error('Access denied: not a participant of this 1-on-1 session');
      }
      return found;
    };

    socket.on(
      'session:join',
      async (
        payload: { sessionId: string; audioEnabled?: boolean; videoEnabled?: boolean },
        ack?: (res: { ok: boolean; error?: string }) => void
      ) => {
        try {
          const { sessionId, audioEnabled = false, videoEnabled = false } = payload;
          const session = await verifyMembership(sessionId);

          const roomName = `session:${sessionId}`;
          await socket.join(roomName);
          joinedSessions.add(sessionId);

          let roomMap = roomPresence.get(sessionId);
          if (!roomMap) {
            roomMap = new Map();
            roomPresence.set(sessionId, roomMap);
          }

          const wasAlreadyPresent = getPresenceList(sessionId).some((p) => p.userId === user.id);

          roomMap.set(socket.id, {
            socketId: socket.id,
            userId: user.id,
            role: user.role,
            fullName: user.fullName,
            audioEnabled,
            videoEnabled,
            joinedAt: new Date().toISOString(),
          });

          const participants = getPresenceList(sessionId);
          const pending = pendingCodeWrites.get(sessionId);
          const effectiveCode = pending ? pending.code : session.currentCode;
          const effectiveLanguage = pending?.language ?? session.language;

          socket.emit('session:state', {
            session,
            currentCode: effectiveCode,
            language: effectiveLanguage,
            participants,
            version: latestVersions.get(sessionId) ?? Date.now(),
          });

          io.to(roomName).emit('room:presence', { participants });

          if (!wasAlreadyPresent) {
            socket.to(roomName).emit('peer:joined', {
              userId: user.id,
              role: user.role,
              fullName: user.fullName,
            });

            const noticeKey = `${sessionId}:${user.id}`;
            const lastNotice = lastJoinSystemNotice.get(noticeKey) ?? 0;
            if (Date.now() - lastNotice > 15000 && session.status === SessionStatus.ACTIVE) {
              lastJoinSystemNotice.set(noticeKey, Date.now());
              const sysMsg = await prisma.message.create({
                data: {
                  sessionId,
                  senderId: null,
                  type: MessageType.SYSTEM,
                  content: `${user.fullName} connected to the live studio.`,
                },
                include: {
                  sender: {
                    select: {
                      id: true,
                      email: true,
                      role: true,
                      profile: { select: { fullName: true, headline: true, avatarUrl: true } },
                    },
                  },
                },
              });
              io.to(roomName).emit('chat:new', { message: sysMsg });
            }
          }

          ack?.({ ok: true });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to join session room',
          });
        }
      }
    );

    socket.on(
      'code:change',
      async (payload: {
        sessionId: string;
        code: string;
        language?: string;
        version?: number;
      }) => {
        try {
          if (!allowEvent('code:change', 50, 2000)) return;
          const { sessionId, code, language, version = Date.now() } = payload ?? {};
          if (!sessionId || typeof code !== 'string' || code.length > 200000) return;
          if (language && !validLanguageSet.has(language)) return;
          if (!joinedSessions.has(sessionId)) return;

          const session = await prisma.session.findUnique({
            where: { id: sessionId },
            select: { status: true, mentorId: true, studentId: true },
          });
          if (!session) return;
          if (session.mentorId !== user.id && session.studentId !== user.id) return;
          if (session.status === SessionStatus.ENDED || session.status === SessionStatus.EXPIRED) {
            socket.emit('session:readonly', { message: 'Session has ended; editing is locked.' });
            return;
          }

          const currentLatest = latestVersions.get(sessionId) ?? 0;
          if (version < currentLatest) {
            return; // Last-write-wins: ignore stale out-of-order edit
          }
          latestVersions.set(sessionId, version);

          scheduleCodePersist(sessionId, code, language);

          socket.to(`session:${sessionId}`).emit('code:sync', {
            code,
            language,
            version,
            updatedBy: {
              userId: user.id,
              fullName: user.fullName,
            },
          });
        } catch (err) {
          console.error('code:change error:', err);
        }
      }
    );

    socket.on(
      'language:change',
      async (payload: { sessionId: string; language: string }) => {
        try {
          if (!allowEvent('language:change', 12, 5000)) return;
          const { sessionId, language } = payload ?? {};
          if (!sessionId || !validLanguageSet.has(language)) return;
          if (!joinedSessions.has(sessionId)) return;

          const session = await prisma.session.findUnique({
            where: { id: sessionId },
            select: { status: true, mentorId: true, studentId: true },
          });
          if (!session) return;
          if (session.status === SessionStatus.ENDED || session.status === SessionStatus.EXPIRED) {
            return;
          }

          const pending = pendingCodeWrites.get(sessionId);
          if (pending) {
            pending.language = language;
          }

          await prisma.session.update({
            where: { id: sessionId },
            data: { language },
          });

          const sysMsg = await prisma.message.create({
            data: {
              sessionId,
              senderId: null,
              type: MessageType.SYSTEM,
              content: `${user.fullName} switched editor language to ${language}.`,
            },
            include: {
              sender: {
                select: {
                  id: true,
                  email: true,
                  role: true,
                  profile: { select: { fullName: true, headline: true, avatarUrl: true } },
                },
              },
            },
          });

          io.to(`session:${sessionId}`).emit('language:sync', {
            language,
            updatedBy: user.fullName,
          });
          io.to(`session:${sessionId}`).emit('chat:new', { message: sysMsg });
        } catch (err) {
          console.error('language:change error:', err);
        }
      }
    );

    socket.on(
      'cursor:change',
      (payload: {
        sessionId: string;
        position: { lineNumber: number; column: number };
        selection?: {
          startLineNumber: number;
          startColumn: number;
          endLineNumber: number;
          endColumn: number;
        };
      }) => {
        if (!allowEvent('cursor:change', 40, 2000)) return;
        if (!payload?.sessionId || !joinedSessions.has(payload.sessionId)) return;
        socket.to(`session:${payload.sessionId}`).emit('cursor:sync', {
          userId: user.id,
          fullName: user.fullName,
          role: user.role,
          position: payload.position,
          selection: payload.selection,
        });
      }
    );

    socket.on(
      'chat:send',
      async (
        payload: {
          sessionId: string;
          content: string;
          type?: 'TEXT' | 'CODE_SNIPPET';
          language?: string;
        },
        ack?: (res: { ok: boolean; message?: unknown; error?: string }) => void
      ) => {
        try {
          if (!allowEvent('chat:send', 25, 15000)) {
            ack?.({ ok: false, error: 'Sending messages too quickly. Please slow down.' });
            return;
          }
          const { sessionId, content, type = 'TEXT', language } = payload ?? {};
          const trimmed = content?.trim() ?? '';
          if (!trimmed || trimmed.length > 8000) {
            ack?.({ ok: false, error: 'Message must be between 1 and 8000 characters' });
            return;
          }

          await verifyMembership(sessionId);

          const message = await prisma.message.create({
            data: {
              sessionId,
              senderId: user.id,
              type: type === 'CODE_SNIPPET' ? MessageType.CODE_SNIPPET : MessageType.TEXT,
              content: trimmed,
              language: type === 'CODE_SNIPPET' ? language || 'typescript' : null,
            },
            include: {
              sender: {
                select: {
                  id: true,
                  email: true,
                  role: true,
                  profile: { select: { fullName: true, headline: true, avatarUrl: true } },
                },
              },
            },
          });

          io.to(`session:${sessionId}`).emit('chat:new', { message });
          ack?.({ ok: true, message });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to send message',
          });
        }
      }
    );

    socket.on('chat:typing', (payload: { sessionId: string; isTyping: boolean }) => {
      if (!joinedSessions.has(payload.sessionId)) return;
      socket.to(`session:${payload.sessionId}`).emit('chat:typing', {
        userId: user.id,
        fullName: user.fullName,
        isTyping: Boolean(payload.isTyping),
      });
    });

    // WebRTC 1-on-1 signaling relay
    socket.on('webrtc:ready', (payload: { sessionId: string }) => {
      if (!joinedSessions.has(payload.sessionId)) return;
      socket.to(`session:${payload.sessionId}`).emit('webrtc:peer-ready', {
        userId: user.id,
        role: user.role,
        fullName: user.fullName,
      });
    });

    socket.on('webrtc:offer', (payload: { sessionId: string; sdp: unknown }) => {
      if (!joinedSessions.has(payload.sessionId)) return;
      socket.to(`session:${payload.sessionId}`).emit('webrtc:offer', {
        fromUserId: user.id,
        fromRole: user.role,
        fromName: user.fullName,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:answer', (payload: { sessionId: string; sdp: unknown }) => {
      if (!joinedSessions.has(payload.sessionId)) return;
      socket.to(`session:${payload.sessionId}`).emit('webrtc:answer', {
        fromUserId: user.id,
        fromRole: user.role,
        fromName: user.fullName,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:ice-candidate', (payload: { sessionId: string; candidate: unknown }) => {
      if (!joinedSessions.has(payload.sessionId)) return;
      socket.to(`session:${payload.sessionId}`).emit('webrtc:ice-candidate', {
        fromUserId: user.id,
        candidate: payload.candidate,
      });
    });

    socket.on(
      'webrtc:media-state',
      (payload: { sessionId: string; audioEnabled: boolean; videoEnabled: boolean }) => {
        if (!joinedSessions.has(payload.sessionId)) return;
        const roomMap = roomPresence.get(payload.sessionId);
        const current = roomMap?.get(socket.id);
        if (current) {
          current.audioEnabled = Boolean(payload.audioEnabled);
          current.videoEnabled = Boolean(payload.videoEnabled);
          roomMap?.set(socket.id, current);
        }
        io.to(`session:${payload.sessionId}`).emit('room:presence', {
          participants: getPresenceList(payload.sessionId),
        });
        socket.to(`session:${payload.sessionId}`).emit('webrtc:media-state', {
          userId: user.id,
          audioEnabled: Boolean(payload.audioEnabled),
          videoEnabled: Boolean(payload.videoEnabled),
        });
      }
    );

    const handleLeaveSession = async (sessionId: string) => {
      await flushPendingCodeWrite(sessionId);
      const roomName = `session:${sessionId}`;
      const roomMap = roomPresence.get(sessionId);
      if (roomMap) {
        roomMap.delete(socket.id);
        const remaining = getPresenceList(sessionId);
        if (roomMap.size === 0) {
          roomPresence.delete(sessionId);
        }
        io.to(roomName).emit('room:presence', { participants: remaining });

        const userStillConnected = remaining.some((p) => p.userId === user.id);
        if (!userStillConnected) {
          socket.to(roomName).emit('peer:left', {
            userId: user.id,
            role: user.role,
            fullName: user.fullName,
          });
        }
      }
      joinedSessions.delete(sessionId);
      await socket.leave(roomName);
    };

    socket.on('session:leave', async (payload: { sessionId: string }) => {
      if (payload?.sessionId) {
        await handleLeaveSession(payload.sessionId);
      }
    });

    socket.on('disconnecting', () => {
      for (const sessionId of Array.from(joinedSessions)) {
        void handleLeaveSession(sessionId);
      }
    });
  });

  // Helper method exposed for session timeout notifier
  io.of('/').adapter.on('error', (err) => {
    console.error('Socket adapter error:', err);
  });

  return io;
}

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
      include: {
        sender: {
          select: {
            id: true,
            email: true,
            role: true,
            profile: { select: { fullName: true, headline: true, avatarUrl: true } },
          },
        },
      },
    });

    io.to(`session:${item.id}`).emit('session:timeout', { session: updated });
    io.to(`session:${item.id}`).emit('session:updated', { session: updated });
    io.to(`session:${item.id}`).emit('chat:new', { message: sysMsg });
  }
}
