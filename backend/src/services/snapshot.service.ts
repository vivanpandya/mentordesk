import { MessageType, SessionStatus } from '@prisma/client';
import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/error.middleware';
import { AuthenticatedUser, CreateSnapshotInput } from '../types';
import { isSessionMember, participantSelect } from './session.service';

async function requireMemberSession(sessionId: string, userId: string) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  }
  if (!isSessionMember(session, userId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  return session;
}

/**
 * Returns chronological chat and system messages for an authorized session participant.
 */
export async function listSessionMessages(sessionId: string, user: AuthenticatedUser) {
  const session = await requireMemberSession(sessionId, user.id);

  return prisma.message.findMany({
    where: { sessionId: session.id },
    include: { sender: { select: participantSelect } },
    orderBy: { createdAt: 'asc' },
  });
}

/**
 * Lists saved code snapshots ordered newest-first for an authorized session participant.
 */
export async function listSessionSnapshots(sessionId: string, user: AuthenticatedUser) {
  const session = await requireMemberSession(sessionId, user.id);

  return prisma.codeSnapshot.findMany({
    where: { sessionId: session.id },
    include: { author: { select: participantSelect } },
    orderBy: { createdAt: 'desc' },
  });
}

/**
 * Persists a named code snapshot checkpoint and broadcasts it to connected peers.
 */
export async function createSessionSnapshot(
  sessionId: string,
  user: AuthenticatedUser,
  input: CreateSnapshotInput,
  io?: SocketIOServer
) {
  const session = await requireMemberSession(sessionId, user.id);

  const snapshot = await prisma.codeSnapshot.create({
    data: {
      sessionId: session.id,
      authorId: user.id,
      label: input.label,
      language: input.language,
      code: input.code,
    },
    include: { author: { select: participantSelect } },
  });

  const systemMessage = await prisma.message.create({
    data: {
      sessionId: session.id,
      senderId: null,
      type: MessageType.SYSTEM,
      content: `${user.profile?.fullName ?? user.email} saved snapshot "${input.label}".`,
    },
    include: { sender: { select: participantSelect } },
  });

  if (io) {
    io.to(`session:${session.id}`).emit('snapshot:created', { snapshot });
    io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
  }

  return snapshot;
}

/**
 * Restores a previously saved snapshot into the active collaborative editor.
 */
export async function restoreSessionSnapshot(
  sessionId: string,
  snapshotId: string,
  user: AuthenticatedUser,
  io?: SocketIOServer
) {
  const session = await requireMemberSession(sessionId, user.id);

  if (session.status === SessionStatus.ENDED || session.status === SessionStatus.EXPIRED) {
    throw new AppError('Cannot restore snapshot into an ended session', 400, 'SESSION_ENDED');
  }

  const snapshot = await prisma.codeSnapshot.findFirst({
    where: { id: snapshotId, sessionId: session.id },
  });
  if (!snapshot) {
    throw new AppError('Snapshot not found', 404, 'SNAPSHOT_NOT_FOUND');
  }

  await prisma.session.update({
    where: { id: session.id },
    data: {
      currentCode: snapshot.code,
      language: snapshot.language,
    },
  });

  const systemMessage = await prisma.message.create({
    data: {
      sessionId: session.id,
      senderId: null,
      type: MessageType.SYSTEM,
      content: `${user.profile?.fullName ?? user.email} restored snapshot "${snapshot.label}".`,
    },
    include: { sender: { select: participantSelect } },
  });

  if (io) {
    io.to(`session:${session.id}`).emit('code:sync', {
      code: snapshot.code,
      language: snapshot.language,
      version: Date.now(),
      updatedBy: {
        userId: user.id,
        fullName: user.profile?.fullName ?? user.email,
      },
    });
    io.to(`session:${session.id}`).emit('language:sync', {
      language: snapshot.language,
      updatedBy: user.profile?.fullName ?? user.email,
    });
    io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
  }

  return { ok: true, code: snapshot.code, language: snapshot.language };
}
