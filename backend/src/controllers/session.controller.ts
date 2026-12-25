import { NextFunction, Request, Response } from 'express';
import { Server as SocketIOServer } from 'socket.io';
import {
  createSessionSchema,
  createSnapshotSchema,
  extendSessionSchema,
  joinSessionSchema,
} from '../lib/validators';
import {
  createMentorSession,
  deleteMentorSession,
  endMentorSession,
  extendMentorSession,
  getSessionForViewer,
  joinSessionByInvite,
  listUserSessions,
  startMentorSession,
} from '../services/session.service';
import {
  createSessionSnapshot,
  listSessionMessages,
  listSessionSnapshots,
  restoreSessionSnapshot,
} from '../services/snapshot.service';

export async function listSessions(req: Request, res: Response, next: NextFunction) {
  try {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
    const sessions = await listUserSessions(req.user!, statusFilter);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
}

export async function createSession(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createSessionSchema.parse(req.body);
    const session = await createMentorSession(req.user!, data);
    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
}

export async function joinSession(req: Request, res: Response, next: NextFunction) {
  try {
    const { inviteCode } = joinSessionSchema.parse(req.body);
    const io = req.app.get('io') as SocketIOServer | undefined;
    const result = await joinSessionByInvite(inviteCode, req.user!, io);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getSession(req: Request, res: Response, next: NextFunction) {
  try {
    const payload = await getSessionForViewer(String(req.params.idOrCode), req.user!);
    res.json(payload);
  } catch (err) {
    next(err);
  }
}

export async function startSession(req: Request, res: Response, next: NextFunction) {
  try {
    const io = req.app.get('io') as SocketIOServer | undefined;
    const session = await startMentorSession(String(req.params.id), req.user!, io);
    res.json({ session });
  } catch (err) {
    next(err);
  }
}

export async function extendSession(req: Request, res: Response, next: NextFunction) {
  try {
    const { minutes } = extendSessionSchema.parse(req.body);
    const io = req.app.get('io') as SocketIOServer | undefined;
    const session = await extendMentorSession(String(req.params.id), req.user!, minutes, io);
    res.json({ session });
  } catch (err) {
    next(err);
  }
}

export async function endSession(req: Request, res: Response, next: NextFunction) {
  try {
    const io = req.app.get('io') as SocketIOServer | undefined;
    const session = await endMentorSession(String(req.params.id), req.user!, io);
    res.json({ session });
  } catch (err) {
    next(err);
  }
}

export async function removeSession(req: Request, res: Response, next: NextFunction) {
  try {
    await deleteMentorSession(String(req.params.id), req.user!);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function getMessages(req: Request, res: Response, next: NextFunction) {
  try {
    const messages = await listSessionMessages(String(req.params.id), req.user!);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
}

export async function getSnapshots(req: Request, res: Response, next: NextFunction) {
  try {
    const snapshots = await listSessionSnapshots(String(req.params.id), req.user!);
    res.json({ snapshots });
  } catch (err) {
    next(err);
  }
}

export async function createSnapshot(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createSnapshotSchema.parse(req.body);
    const io = req.app.get('io') as SocketIOServer | undefined;
    const snapshot = await createSessionSnapshot(String(req.params.id), req.user!, data, io);
    res.status(201).json({ snapshot });
  } catch (err) {
    next(err);
  }
}

export async function restoreSnapshot(req: Request, res: Response, next: NextFunction) {
  try {
    const io = req.app.get('io') as SocketIOServer | undefined;
    const result = await restoreSessionSnapshot(
      String(req.params.id),
      String(req.params.snapshotId),
      req.user!,
      io
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}
