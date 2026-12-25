import { UserRole } from './auth';

export interface RoomParticipant {
  socketId: string;
  userId: string;
  role: UserRole;
  fullName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  joinedAt: string;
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

export interface RemoteCursorState {
  userId: string;
  fullName: string;
  role: UserRole;
  position: CursorPosition;
  selection?: CursorSelection;
}

export interface SandboxLogEntry {
  level: 'log' | 'warn' | 'error' | 'info';
  text: string;
  timestamp: number;
}

export interface SandboxResult {
  logs: SandboxLogEntry[];
  durationMs: number;
  timedOut: boolean;
  error?: string;
}
