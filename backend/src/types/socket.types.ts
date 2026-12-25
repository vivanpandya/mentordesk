import { UserRole } from '@prisma/client';

/**
 * Minimal user identity cached on each verified Socket.io connection.
 */
export interface SocketUser {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
}

/**
 * Live room presence entry tracking connection and audio/video state.
 */
export interface RoomParticipant {
  socketId: string;
  userId: string;
  role: UserRole;
  fullName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  joinedAt: string;
}

/**
 * Debounced editor snapshot queued for batched persistence to PostgreSQL.
 */
export interface PendingCodeWrite {
  code: string;
  language?: string;
  timer: NodeJS.Timeout;
}

export interface CodeChangePayload {
  sessionId: string;
  code: string;
  language?: string;
  version?: number;
}

export interface CursorPosition {
  lineNumber: number;
  column: number;
}

export interface CursorSelection {
  startLineNumber: number;
  startColumn: number;
  endLineNumber: number;
  endColumn: number;
}

export interface CursorChangePayload {
  sessionId: string;
  position: CursorPosition;
  selection?: CursorSelection;
}

export interface ChatSendPayload {
  sessionId: string;
  content: string;
  type?: 'TEXT' | 'CODE_SNIPPET';
  language?: string;
}

export interface MediaStatePayload {
  sessionId: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
}
