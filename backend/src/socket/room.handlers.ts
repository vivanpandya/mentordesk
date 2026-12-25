import { MessageType, SessionStatus } from '@prisma/client';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { prisma } from '../lib/prisma';
import { SUPPORTED_LANGUAGES } from '../lib/templates';
import { expireSessionIfNeeded, participantSelect } from '../services/session.service';
import {
  ChatSendPayload,
  CodeChangePayload,
  CursorChangePayload,
  SocketUser,
} from '../types';
import {
  flushPendingCodeWrite,
  getLatestCodeVersion,
  getPendingCodeWrite,
  getPresenceList,
  removeRoomSocket,
  scheduleCodePersist,
  setLatestCodeVersion,
  shouldEmitJoinNotice,
  upsertRoomParticipant,
} from './presence.store';

const validLanguageSet = new Set<string>(SUPPORTED_LANGUAGES);

interface RoomContext {
  io: SocketIOServer;
  socket: Socket;
  user: SocketUser;
  joinedSessions: Set<string>;
  allowEvent: (key: string, maxRequests: number, windowMs: number) => boolean;
}

async function verifyMembership(sessionId: string, userId: string) {
  const found = await expireSessionIfNeeded(sessionId);
  if (!found) {
    throw new Error('Session not found');
  }
  if (found.mentorId !== userId && found.studentId !== userId) {
    throw new Error('Access denied: not a participant of this 1-on-1 session');
  }
  return found;
}

/**
 * Registers room lifecycle, collaborative editor synchronization, cursor presence,
 * and persistent session chat handlers on an authenticated client socket.
 */
export function registerRoomHandlers({
  io,
  socket,
  user,
  joinedSessions,
  allowEvent,
}: RoomContext) {
  socket.on(
    'session:join',
    async (
      payload: { sessionId: string; audioEnabled?: boolean; videoEnabled?: boolean },
      ack?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const { sessionId, audioEnabled = false, videoEnabled = false } = payload;
        const session = await verifyMembership(sessionId, user.id);

        const roomName = `session:${sessionId}`;
        await socket.join(roomName);
        joinedSessions.add(sessionId);

        const wasAlreadyPresent = getPresenceList(sessionId).some((p) => p.userId === user.id);

        upsertRoomParticipant(sessionId, {
          socketId: socket.id,
          userId: user.id,
          role: user.role,
          fullName: user.fullName,
          audioEnabled,
          videoEnabled,
          joinedAt: new Date().toISOString(),
        });

        const participants = getPresenceList(sessionId);
        const pending = getPendingCodeWrite(sessionId);
        const effectiveCode = pending ? pending.code : session.currentCode;
        const effectiveLanguage = pending?.language ?? session.language;

        socket.emit('session:state', {
          session,
          currentCode: effectiveCode,
          language: effectiveLanguage,
          participants,
          version: getLatestCodeVersion(sessionId) || Date.now(),
        });

        io.to(roomName).emit('room:presence', { participants });

        if (!wasAlreadyPresent) {
          socket.to(roomName).emit('peer:joined', {
            userId: user.id,
            role: user.role,
            fullName: user.fullName,
          });

          if (shouldEmitJoinNotice(sessionId, user.id) && session.status === SessionStatus.ACTIVE) {
            const sysMsg = await prisma.message.create({
              data: {
                sessionId,
                senderId: null,
                type: MessageType.SYSTEM,
                content: `${user.fullName} connected to the live studio.`,
              },
              include: { sender: { select: participantSelect } },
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

  socket.on('code:change', async (payload: CodeChangePayload) => {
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

      if (version < getLatestCodeVersion(sessionId)) {
        return; // Last-write-wins: drop stale out-of-order edit
      }
      setLatestCodeVersion(sessionId, version);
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
  });

  socket.on('language:change', async (payload: { sessionId: string; language: string }) => {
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

      const pending = getPendingCodeWrite(sessionId);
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
        include: { sender: { select: participantSelect } },
      });

      io.to(`session:${sessionId}`).emit('language:sync', {
        language,
        updatedBy: user.fullName,
      });
      io.to(`session:${sessionId}`).emit('chat:new', { message: sysMsg });
    } catch (err) {
      console.error('language:change error:', err);
    }
  });

  socket.on('cursor:change', (payload: CursorChangePayload) => {
    if (!allowEvent('cursor:change', 40, 2000)) return;
    if (!payload?.sessionId || !joinedSessions.has(payload.sessionId)) return;

    socket.to(`session:${payload.sessionId}`).emit('cursor:sync', {
      userId: user.id,
      fullName: user.fullName,
      role: user.role,
      position: payload.position,
      selection: payload.selection,
    });
  });

  socket.on(
    'chat:send',
    async (
      payload: ChatSendPayload,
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

        await verifyMembership(sessionId, user.id);

        const message = await prisma.message.create({
          data: {
            sessionId,
            senderId: user.id,
            type: type === 'CODE_SNIPPET' ? MessageType.CODE_SNIPPET : MessageType.TEXT,
            content: trimmed,
            language: type === 'CODE_SNIPPET' ? language || 'typescript' : null,
          },
          include: { sender: { select: participantSelect } },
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

  const handleLeaveSession = async (sessionId: string) => {
    await flushPendingCodeWrite(sessionId);
    const roomName = `session:${sessionId}`;
    const { existed, remaining } = removeRoomSocket(sessionId, socket.id);

    if (existed) {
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
}
