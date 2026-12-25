import crypto from 'crypto';
import { MessageType, Prisma, SessionStatus, UserRole } from '@prisma/client';
import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../lib/prisma';
import { getStarterTemplate } from '../lib/templates';
import { AppError } from '../middlewares/error.middleware';
import { AuthenticatedUser, CreateSessionInput, JoinOutcome } from '../types';

export const participantSelect = {
  id: true,
  email: true,
  role: true,
  profile: {
    select: {
      fullName: true,
      headline: true,
      avatarUrl: true,
      skills: true,
    },
  },
} satisfies Prisma.UserSelect;

export const sessionInclude = {
  mentor: { select: participantSelect },
  student: { select: participantSelect },
  _count: {
    select: {
      messages: true,
      codeSnapshots: true,
    },
  },
} satisfies Prisma.SessionInclude;

/**
 * Normalizes a full invite URL or mixed-case code into lowercase `md-xxxxxx` format.
 */
export function normalizeInviteCode(raw: string): string {
  const trimmed = raw.trim();
  const maybeUrlSegment = trimmed.split('/').filter(Boolean).pop() ?? trimmed;
  return maybeUrlSegment.split('?')[0].toLowerCase().trim();
}

function generateInviteCode(): string {
  const bytes = crypto.randomBytes(4).toString('hex');
  return `md-${bytes.slice(0, 6)}`;
}

async function generateUniqueInviteCode(): Promise<string> {
  let inviteCode = generateInviteCode();
  for (let attempt = 0; attempt < 5; attempt++) {
    const collision = await prisma.session.findUnique({ where: { inviteCode } });
    if (!collision) break;
    inviteCode = generateInviteCode();
  }
  return inviteCode;
}

/**
 * Checks whether a user belongs to a 1-on-1 mentorship room as its mentor or enrolled student.
 */
export function isSessionMember(
  session: { mentorId: string; studentId: string | null },
  userId: string
): boolean {
  return session.mentorId === userId || session.studentId === userId;
}

/**
 * Transitions an active session past its `expiresAt` timestamp to `EXPIRED` and records a system note.
 */
export async function expireSessionIfNeeded(sessionId: string) {
  const existing = await prisma.session.findUnique({
    where: { id: sessionId },
    include: sessionInclude,
  });
  if (!existing) return null;

  if (
    existing.status === SessionStatus.ACTIVE &&
    existing.expiresAt &&
    existing.expiresAt.getTime() <= Date.now()
  ) {
    const updated = await prisma.session.update({
      where: { id: existing.id },
      data: {
        status: SessionStatus.EXPIRED,
        endedAt: existing.expiresAt,
      },
      include: sessionInclude,
    });

    await prisma.message.create({
      data: {
        sessionId: existing.id,
        senderId: null,
        type: MessageType.SYSTEM,
        content: 'Session time limit reached. Workspace transitioned to read-only review.',
      },
    });

    return updated;
  }

  return existing;
}

export async function findSessionByIdOrCode(idOrCode: string) {
  const byId = await prisma.session.findUnique({
    where: { id: idOrCode },
    include: sessionInclude,
  });
  if (byId) return byId;

  const normalized = normalizeInviteCode(idOrCode);
  return prisma.session.findUnique({
    where: { inviteCode: normalized },
    include: sessionInclude,
  });
}

/**
 * Lists mentorship sessions accessible to the authenticated user after lazily expiring overdue rooms.
 */
export async function listUserSessions(user: AuthenticatedUser, statusFilter?: string) {
  await prisma.session.updateMany({
    where: {
      status: SessionStatus.ACTIVE,
      expiresAt: { lte: new Date() },
      OR: [{ mentorId: user.id }, { studentId: user.id }],
    },
    data: {
      status: SessionStatus.EXPIRED,
      endedAt: new Date(),
    },
  });

  const where: Prisma.SessionWhereInput =
    user.role === UserRole.MENTOR ? { mentorId: user.id } : { studentId: user.id };

  if (
    statusFilter &&
    ['SCHEDULED', 'ACTIVE', 'ENDED', 'EXPIRED'].includes(statusFilter.toUpperCase())
  ) {
    where.status = statusFilter.toUpperCase() as SessionStatus;
  }

  return prisma.session.findMany({
    where,
    include: sessionInclude,
    orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
  });
}

/**
 * Creates a new 1-on-1 mentorship room with starter template code and initial checkpoint snapshot.
 */
export async function createMentorSession(mentor: AuthenticatedUser, input: CreateSessionInput) {
  const inviteCode = await generateUniqueInviteCode();
  const now = new Date();
  const initialCode =
    input.starterCode !== undefined && input.starterCode.length > 0
      ? input.starterCode
      : getStarterTemplate(input.language);

  const isActive = input.startImmediately;
  const expiresAt = isActive
    ? new Date(now.getTime() + input.durationMinutes * 60_000)
    : null;

  return prisma.session.create({
    data: {
      inviteCode,
      title: input.title,
      topic: input.topic,
      mentorId: mentor.id,
      status: isActive ? SessionStatus.ACTIVE : SessionStatus.SCHEDULED,
      language: input.language,
      currentCode: initialCode,
      durationMinutes: input.durationMinutes,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : now,
      startedAt: isActive ? now : null,
      expiresAt,
      messages: {
        create: {
          senderId: null,
          type: MessageType.SYSTEM,
          content: `Session "${input.title}" created by ${mentor.profile?.fullName ?? mentor.email}. Share invite code ${inviteCode} with one student.`,
        },
      },
      codeSnapshots: {
        create: {
          authorId: mentor.id,
          label: 'Initial starter code',
          language: input.language,
          code: initialCode,
        },
      },
    },
    include: sessionInclude,
  });
}

/**
 * Resolves a session by ID or invite code for the studio workspace or join preview page.
 */
export async function getSessionForViewer(idOrCode: string, user: AuthenticatedUser) {
  const found = await findSessionByIdOrCode(idOrCode);
  if (!found) {
    throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  }

  const session = (await expireSessionIfNeeded(found.id)) ?? found;

  if (isSessionMember(session, user.id)) {
    return { session, isMember: true, canJoin: false };
  }

  if (
    user.role === UserRole.STUDENT &&
    session.studentId === null &&
    session.status !== SessionStatus.ENDED &&
    session.status !== SessionStatus.EXPIRED
  ) {
    return {
      session: {
        ...session,
        currentCode: '',
      },
      isMember: false,
      canJoin: true,
    };
  }

  throw new AppError(
    'You do not have access to this private 1-on-1 session',
    403,
    'FORBIDDEN_SESSION'
  );
}

/**
 * Claims the single student seat for a session via invite code, enforcing strict 1-on-1 capacity.
 */
export async function joinSessionByInvite(
  rawInviteCode: string,
  user: AuthenticatedUser,
  io?: SocketIOServer
): Promise<{ session: NonNullable<Awaited<ReturnType<typeof expireSessionIfNeeded>>>; joinedAs: JoinOutcome }> {
  const inviteCode = normalizeInviteCode(rawInviteCode);
  const found = await prisma.session.findUnique({
    where: { inviteCode },
    include: sessionInclude,
  });

  if (!found) {
    throw new AppError('No mentorship session found for that invite code', 404, 'SESSION_NOT_FOUND');
  }

  const session = (await expireSessionIfNeeded(found.id)) ?? found;

  if (session.status === SessionStatus.ENDED || session.status === SessionStatus.EXPIRED) {
    if (isSessionMember(session, user.id)) {
      return { session, joinedAs: 'READ_ONLY' };
    }
    throw new AppError('This mentorship session has already ended', 410, 'SESSION_ENDED');
  }

  if (session.mentorId === user.id) {
    return { session, joinedAs: 'MENTOR' };
  }

  if (user.role === UserRole.MENTOR) {
    throw new AppError(
      'Only student accounts can join another mentor’s 1-on-1 session',
      403,
      'ROLE_MISMATCH'
    );
  }

  if (session.studentId && session.studentId !== user.id) {
    throw new AppError(
      'This private 1-on-1 session already has an enrolled student',
      403,
      'SESSION_FULL'
    );
  }

  if (session.studentId === user.id) {
    return { session, joinedAs: 'STUDENT' };
  }

  const now = new Date();
  const shouldActivate = session.status === SessionStatus.SCHEDULED;
  const startedAt = session.startedAt ?? now;
  const expiresAt =
    session.expiresAt ?? new Date(startedAt.getTime() + session.durationMinutes * 60_000);

  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      studentId: user.id,
      status: shouldActivate ? SessionStatus.ACTIVE : session.status,
      startedAt,
      expiresAt,
    },
    include: sessionInclude,
  });

  const systemMessage = await prisma.message.create({
    data: {
      sessionId: session.id,
      senderId: null,
      type: MessageType.SYSTEM,
      content: `${user.profile?.fullName ?? user.email} joined the 1-on-1 session via invite link.`,
    },
    include: { sender: { select: participantSelect } },
  });

  if (io) {
    io.to(`session:${session.id}`).emit('session:updated', { session: updated });
    io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
  }

  return { session: updated, joinedAs: 'STUDENT' };
}

/**
 * Transitions a scheduled room owned by the mentor into `ACTIVE` state.
 */
export async function startMentorSession(
  sessionId: string,
  mentor: AuthenticatedUser,
  io?: SocketIOServer
) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  }
  if (session.mentorId !== mentor.id) {
    throw new AppError('Only the session mentor can start it', 403, 'FORBIDDEN');
  }
  if (session.status === SessionStatus.ENDED || session.status === SessionStatus.EXPIRED) {
    throw new AppError('Ended sessions cannot be restarted', 400, 'SESSION_ENDED');
  }

  const now = new Date();
  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      status: SessionStatus.ACTIVE,
      startedAt: session.startedAt ?? now,
      expiresAt: session.expiresAt ?? new Date(now.getTime() + session.durationMinutes * 60_000),
    },
    include: sessionInclude,
  });

  const systemMessage = await prisma.message.create({
    data: {
      sessionId: session.id,
      senderId: null,
      type: MessageType.SYSTEM,
      content: `Session started by ${mentor.profile?.fullName ?? mentor.email}.`,
    },
    include: { sender: { select: participantSelect } },
  });

  if (io) {
    io.to(`session:${session.id}`).emit('session:updated', { session: updated });
    io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
  }

  return updated;
}

/**
 * Adds minutes to an active session's expiration deadline.
 */
export async function extendMentorSession(
  sessionId: string,
  mentor: AuthenticatedUser,
  minutes: number,
  io?: SocketIOServer
) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  }
  if (session.mentorId !== mentor.id) {
    throw new AppError('Only the session mentor can extend time', 403, 'FORBIDDEN');
  }
  if (session.status !== SessionStatus.ACTIVE) {
    throw new AppError('Only active sessions can be extended', 400, 'NOT_ACTIVE');
  }

  const baseTime =
    session.expiresAt && session.expiresAt.getTime() > Date.now()
      ? session.expiresAt.getTime()
      : Date.now();
  const newExpiresAt = new Date(baseTime + minutes * 60_000);

  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      expiresAt: newExpiresAt,
      durationMinutes: session.durationMinutes + minutes,
    },
    include: sessionInclude,
  });

  const systemMessage = await prisma.message.create({
    data: {
      sessionId: session.id,
      senderId: null,
      type: MessageType.SYSTEM,
      content: `Mentor extended the session by +${minutes} minutes.`,
    },
    include: { sender: { select: participantSelect } },
  });

  if (io) {
    io.to(`session:${session.id}`).emit('session:updated', { session: updated });
    io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
  }

  return updated;
}

/**
 * Marks a session ended, archives a final snapshot, and notifies connected clients.
 */
export async function endMentorSession(
  sessionId: string,
  mentor: AuthenticatedUser,
  io?: SocketIOServer
) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  }
  if (session.mentorId !== mentor.id) {
    throw new AppError('Only the session mentor can end it', 403, 'FORBIDDEN');
  }

  const now = new Date();
  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      status: SessionStatus.ENDED,
      endedAt: now,
    },
    include: sessionInclude,
  });

  await prisma.codeSnapshot.create({
    data: {
      sessionId: session.id,
      authorId: mentor.id,
      label: 'Final session snapshot',
      language: session.language,
      code: session.currentCode,
    },
  });

  const systemMessage = await prisma.message.create({
    data: {
      sessionId: session.id,
      senderId: null,
      type: MessageType.SYSTEM,
      content: `Session ended by ${mentor.profile?.fullName ?? mentor.email}. Read-only review preserved.`,
    },
    include: { sender: { select: participantSelect } },
  });

  if (io) {
    io.to(`session:${session.id}`).emit('session:ended', { session: updated });
    io.to(`session:${session.id}`).emit('session:updated', { session: updated });
    io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
  }

  return updated;
}

/**
 * Permanently deletes a mentorship room owned by the requesting mentor.
 */
export async function deleteMentorSession(sessionId: string, mentor: AuthenticatedUser) {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) {
    throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  }
  if (session.mentorId !== mentor.id) {
    throw new AppError('Only the session mentor can delete it', 403, 'FORBIDDEN');
  }

  await prisma.session.delete({ where: { id: session.id } });
}
