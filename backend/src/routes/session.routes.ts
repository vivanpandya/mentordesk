import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { MessageType, Prisma, SessionStatus, UserRole } from '@prisma/client';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { getStarterTemplate, SUPPORTED_LANGUAGES } from '../lib/templates';
import { requireAuth, requireRole } from '../middleware/auth';
import { sessionMutationLimiter } from '../middleware/rateLimit';
import { AppError } from '../middleware/error';

const router = Router();

const createSessionSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(120).trim(),
  topic: z.string().max(240).optional().default('').transform((v) => v.trim()),
  language: z.enum(SUPPORTED_LANGUAGES).default('typescript'),
  durationMinutes: z.coerce.number().int().min(15).max(180).default(60),
  scheduledAt: z.string().datetime().optional().nullable(),
  starterCode: z.string().max(100000).optional(),
  startImmediately: z.boolean().optional().default(false),
});

const joinSessionSchema = z.object({
  inviteCode: z.string().min(3, 'Invite code or URL is required').max(200).trim(),
});

const extendSessionSchema = z.object({
  minutes: z.coerce.number().int().min(5).max(60).default(15),
});

const createSnapshotSchema = z.object({
  label: z.string().min(1, 'Snapshot label is required').max(100).trim(),
  language: z.enum(SUPPORTED_LANGUAGES),
  code: z.string().max(200000),
});

const participantSelect = {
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

export function normalizeInviteCode(raw: string): string {
  const trimmed = raw.trim();
  const maybeUrlSegment = trimmed.split('/').filter(Boolean).pop() ?? trimmed;
  return maybeUrlSegment.split('?')[0].toLowerCase().trim();
}

function generateInviteCode(): string {
  const bytes = crypto.randomBytes(4).toString('hex');
  return `md-${bytes.slice(0, 6)}`;
}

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

function isSessionMember(
  session: { mentorId: string; studentId: string | null },
  userId: string
): boolean {
  return session.mentorId === userId || session.studentId === userId;
}

async function findSessionByIdOrCode(idOrCode: string) {
  const normalized = normalizeInviteCode(idOrCode);
  const byId = await prisma.session.findUnique({
    where: { id: idOrCode },
    include: sessionInclude,
  });
  if (byId) return byId;

  return prisma.session.findUnique({
    where: { inviteCode: normalized },
    include: sessionInclude,
  });
}

// List sessions for the authenticated user (mentor's created or student's joined)
router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const statusFilter = req.query.status as string | undefined;

    // Expire overdue active sessions owned/joined by user before returning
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
      user.role === UserRole.MENTOR
        ? { mentorId: user.id }
        : { studentId: user.id };

    if (
      statusFilter &&
      ['SCHEDULED', 'ACTIVE', 'ENDED', 'EXPIRED'].includes(statusFilter.toUpperCase())
    ) {
      where.status = statusFilter.toUpperCase() as SessionStatus;
    }

    const sessions = await prisma.session.findMany({
      where,
      include: sessionInclude,
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });

    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

// Create a new 1-on-1 session (Mentor only)
router.post(
  '/',
  requireAuth,
  requireRole(UserRole.MENTOR),
  sessionMutationLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createSessionSchema.parse(req.body);
      const user = req.user!;

      let inviteCode = generateInviteCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const collision = await prisma.session.findUnique({ where: { inviteCode } });
        if (!collision) break;
        inviteCode = generateInviteCode();
      }

      const now = new Date();
      const initialCode =
        data.starterCode !== undefined && data.starterCode.length > 0
          ? data.starterCode
          : getStarterTemplate(data.language);

      const isActive = data.startImmediately;
      const expiresAt = isActive
        ? new Date(now.getTime() + data.durationMinutes * 60_000)
        : null;

      const session = await prisma.session.create({
        data: {
          inviteCode,
          title: data.title,
          topic: data.topic,
          mentorId: user.id,
          status: isActive ? SessionStatus.ACTIVE : SessionStatus.SCHEDULED,
          language: data.language,
          currentCode: initialCode,
          durationMinutes: data.durationMinutes,
          scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : now,
          startedAt: isActive ? now : null,
          expiresAt,
          messages: {
            create: {
              senderId: null,
              type: MessageType.SYSTEM,
              content: `Session "${data.title}" created by ${user.profile?.fullName ?? user.email}. Share invite code ${inviteCode} with one student.`,
            },
          },
          codeSnapshots: {
            create: {
              authorId: user.id,
              label: 'Initial starter code',
              language: data.language,
              code: initialCode,
            },
          },
        },
        include: sessionInclude,
      });

      res.status(201).json({ session });
    } catch (err) {
      next(err);
    }
  }
);

// Join a session via invite code or URL
router.post('/join', requireAuth, sessionMutationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { inviteCode: rawInvite } = joinSessionSchema.parse(req.body);
    const inviteCode = normalizeInviteCode(rawInvite);
    const user = req.user!;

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
        res.json({ session, joinedAs: 'READ_ONLY' });
        return;
      }
      throw new AppError('This mentorship session has already ended', 410, 'SESSION_ENDED');
    }

    // Mentor re-entering their own session
    if (session.mentorId === user.id) {
      res.json({ session, joinedAs: 'MENTOR' });
      return;
    }

    // Another mentor trying to join someone else's session as student
    if (user.role === UserRole.MENTOR) {
      throw new AppError(
        'Only student accounts can join another mentor’s 1-on-1 session',
        403,
        'ROLE_MISMATCH'
      );
    }

    // Enforce strict 1-on-1 session capacity
    if (session.studentId && session.studentId !== user.id) {
      throw new AppError(
        'This private 1-on-1 session already has an enrolled student',
        403,
        'SESSION_FULL'
      );
    }

    // Same student rejoining
    if (session.studentId === user.id) {
      res.json({ session, joinedAs: 'STUDENT' });
      return;
    }

    // Bind student to session and activate if scheduled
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
      include: {
        sender: { select: participantSelect },
      },
    });

    const io = req.app.get('io') as SocketIOServer | undefined;
    if (io) {
      io.to(`session:${session.id}`).emit('session:updated', { session: updated });
      io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
    }

    res.json({ session: updated, joinedAs: 'STUDENT' });
  } catch (err) {
    next(err);
  }
});

// Get session details by UUID or inviteCode
router.get('/:idOrCode', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const found = await findSessionByIdOrCode(String(req.params.idOrCode));

    if (!found) {
      throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
    }

    const session = (await expireSessionIfNeeded(found.id)) ?? found;

    if (isSessionMember(session, user.id)) {
      res.json({ session, isMember: true, canJoin: false });
      return;
    }

    // Allow authenticated student to preview an open invite before joining
    if (
      user.role === UserRole.STUDENT &&
      session.studentId === null &&
      session.status !== SessionStatus.ENDED &&
      session.status !== SessionStatus.EXPIRED
    ) {
      res.json({
        session: {
          ...session,
          currentCode: '', // Do not expose room code before joining
        },
        isMember: false,
        canJoin: true,
      });
      return;
    }

    throw new AppError(
      'You do not have access to this private 1-on-1 session',
      403,
      'FORBIDDEN_SESSION'
    );
  } catch (err) {
    next(err);
  }
});

// Start a scheduled session (Mentor only)
router.post(
  '/:id/start',
  requireAuth,
  requireRole(UserRole.MENTOR),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const session = await prisma.session.findUnique({
        where: { id: String(req.params.id) },
      });

      if (!session) {
        throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
      }
      if (session.mentorId !== user.id) {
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
          expiresAt:
            session.expiresAt ?? new Date(now.getTime() + session.durationMinutes * 60_000),
        },
        include: sessionInclude,
      });

      const systemMessage = await prisma.message.create({
        data: {
          sessionId: session.id,
          senderId: null,
          type: MessageType.SYSTEM,
          content: `Session started by ${user.profile?.fullName ?? user.email}.`,
        },
        include: { sender: { select: participantSelect } },
      });

      const io = req.app.get('io') as SocketIOServer | undefined;
      if (io) {
        io.to(`session:${session.id}`).emit('session:updated', { session: updated });
        io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
      }

      res.json({ session: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Extend active session duration (Mentor only)
router.post(
  '/:id/extend',
  requireAuth,
  requireRole(UserRole.MENTOR),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { minutes } = extendSessionSchema.parse(req.body);
      const user = req.user!;
      const session = await prisma.session.findUnique({
        where: { id: String(req.params.id) },
      });

      if (!session) {
        throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
      }
      if (session.mentorId !== user.id) {
        throw new AppError('Only the session mentor can extend time', 403, 'FORBIDDEN');
      }
      if (session.status !== SessionStatus.ACTIVE) {
        throw new AppError('Only active sessions can be extended', 400, 'NOT_ACTIVE');
      }

      const baseTime = session.expiresAt && session.expiresAt.getTime() > Date.now()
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

      const io = req.app.get('io') as SocketIOServer | undefined;
      if (io) {
        io.to(`session:${session.id}`).emit('session:updated', { session: updated });
        io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
      }

      res.json({ session: updated });
    } catch (err) {
      next(err);
    }
  }
);

// End an active/scheduled session (Mentor only)
router.post(
  '/:id/end',
  requireAuth,
  requireRole(UserRole.MENTOR),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const session = await prisma.session.findUnique({
        where: { id: String(req.params.id) },
      });

      if (!session) {
        throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
      }
      if (session.mentorId !== user.id) {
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
          authorId: user.id,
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
          content: `Session ended by ${user.profile?.fullName ?? user.email}. Read-only review preserved.`,
        },
        include: { sender: { select: participantSelect } },
      });

      const io = req.app.get('io') as SocketIOServer | undefined;
      if (io) {
        io.to(`session:${session.id}`).emit('session:ended', { session: updated });
        io.to(`session:${session.id}`).emit('session:updated', { session: updated });
        io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
      }

      res.json({ session: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Delete a session (Mentor only)
router.delete(
  '/:id',
  requireAuth,
  requireRole(UserRole.MENTOR),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const session = await prisma.session.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!session) {
        throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
      }
      if (session.mentorId !== user.id) {
        throw new AppError('Only the session mentor can delete it', 403, 'FORBIDDEN');
      }

      await prisma.session.delete({ where: { id: session.id } });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// Fetch chronological session chat messages
router.get('/:id/messages', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const session = await prisma.session.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!session) {
      throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
    }
    if (!isSessionMember(session, user.id)) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const messages = await prisma.message.findMany({
      where: { sessionId: session.id },
      include: { sender: { select: participantSelect } },
      orderBy: { createdAt: 'asc' },
    });

    res.json({ messages });
  } catch (err) {
    next(err);
  }
});

// List code snapshots for a session
router.get('/:id/snapshots', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const session = await prisma.session.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!session) {
      throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
    }
    if (!isSessionMember(session, user.id)) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const snapshots = await prisma.codeSnapshot.findMany({
      where: { sessionId: session.id },
      include: { author: { select: participantSelect } },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ snapshots });
  } catch (err) {
    next(err);
  }
});

// Save a named code snapshot
router.post('/:id/snapshots', requireAuth, sessionMutationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const data = createSnapshotSchema.parse(req.body);
    const session = await prisma.session.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!session) {
      throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
    }
    if (!isSessionMember(session, user.id)) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const snapshot = await prisma.codeSnapshot.create({
      data: {
        sessionId: session.id,
        authorId: user.id,
        label: data.label,
        language: data.language,
        code: data.code,
      },
      include: { author: { select: participantSelect } },
    });

    const systemMessage = await prisma.message.create({
      data: {
        sessionId: session.id,
        senderId: null,
        type: MessageType.SYSTEM,
        content: `${user.profile?.fullName ?? user.email} saved snapshot "${data.label}".`,
      },
      include: { sender: { select: participantSelect } },
    });

    const io = req.app.get('io') as SocketIOServer | undefined;
    if (io) {
      io.to(`session:${session.id}`).emit('snapshot:created', { snapshot });
      io.to(`session:${session.id}`).emit('chat:new', { message: systemMessage });
    }

    res.status(201).json({ snapshot });
  } catch (err) {
    next(err);
  }
});

// Restore a snapshot into the active shared editor
router.post(
  '/:id/snapshots/:snapshotId/restore',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const session = await prisma.session.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!session) {
        throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
      }
      if (!isSessionMember(session, user.id)) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      }
      if (session.status === SessionStatus.ENDED || session.status === SessionStatus.EXPIRED) {
        throw new AppError('Cannot restore snapshot into an ended session', 400, 'SESSION_ENDED');
      }

      const snapshot = await prisma.codeSnapshot.findFirst({
        where: { id: String(req.params.snapshotId), sessionId: session.id },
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

      const io = req.app.get('io') as SocketIOServer | undefined;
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

      res.json({ ok: true, code: snapshot.code, language: snapshot.language });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
