import { prisma } from '../lib/prisma';
import { PendingCodeWrite, RoomParticipant } from '../types';

const roomPresence = new Map<string, Map<string, RoomParticipant>>();
const pendingCodeWrites = new Map<string, PendingCodeWrite>();
const latestVersions = new Map<string, number>();
const lastJoinSystemNotice = new Map<string, number>();

/**
 * Returns deduplicated active participants for a room keyed by user ID so browser refreshes
 * never render duplicate presence badges.
 */
export function getPresenceList(sessionId: string): RoomParticipant[] {
  const roomMap = roomPresence.get(sessionId);
  if (!roomMap) return [];

  const byUser = new Map<string, RoomParticipant>();
  for (const participant of roomMap.values()) {
    byUser.set(participant.userId, participant);
  }
  return Array.from(byUser.values());
}

export function upsertRoomParticipant(sessionId: string, participant: RoomParticipant) {
  let roomMap = roomPresence.get(sessionId);
  if (!roomMap) {
    roomMap = new Map();
    roomPresence.set(sessionId, roomMap);
  }
  roomMap.set(participant.socketId, participant);
}

export function updateParticipantMediaState(
  sessionId: string,
  socketId: string,
  audioEnabled: boolean,
  videoEnabled: boolean
) {
  const roomMap = roomPresence.get(sessionId);
  const current = roomMap?.get(socketId);
  if (!current || !roomMap) return;

  current.audioEnabled = audioEnabled;
  current.videoEnabled = videoEnabled;
  roomMap.set(socketId, current);
}

export function removeRoomSocket(sessionId: string, socketId: string): {
  existed: boolean;
  remaining: RoomParticipant[];
} {
  const roomMap = roomPresence.get(sessionId);
  if (!roomMap) {
    return { existed: false, remaining: [] };
  }
  roomMap.delete(socketId);
  const remaining = getPresenceList(sessionId);
  if (roomMap.size === 0) {
    roomPresence.delete(sessionId);
  }
  return { existed: true, remaining };
}

export async function flushPendingCodeWrite(sessionId: string) {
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

export function scheduleCodePersist(sessionId: string, code: string, language?: string) {
  const existing = pendingCodeWrites.get(sessionId);
  if (existing) {
    clearTimeout(existing.timer);
  }
  const timer = setTimeout(() => {
    void flushPendingCodeWrite(sessionId);
  }, 400);

  pendingCodeWrites.set(sessionId, { code, language, timer });
}

export function getPendingCodeWrite(sessionId: string) {
  return pendingCodeWrites.get(sessionId);
}

export function getLatestCodeVersion(sessionId: string) {
  return latestVersions.get(sessionId) ?? 0;
}

export function setLatestCodeVersion(sessionId: string, version: number) {
  latestVersions.set(sessionId, version);
}

export function shouldEmitJoinNotice(sessionId: string, userId: string): boolean {
  const noticeKey = `${sessionId}:${userId}`;
  const lastNotice = lastJoinSystemNotice.get(noticeKey) ?? 0;
  if (Date.now() - lastNotice <= 15000) {
    return false;
  }
  lastJoinSystemNotice.set(noticeKey, Date.now());
  return true;
}
