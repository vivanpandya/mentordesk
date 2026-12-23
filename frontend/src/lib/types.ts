export type UserRole = 'MENTOR' | 'STUDENT';

export type SessionStatus = 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'EXPIRED';

export type MessageType = 'TEXT' | 'CODE_SNIPPET' | 'SYSTEM';

export interface UserProfile {
  id: string;
  userId?: string;
  fullName: string;
  headline: string;
  bio: string;
  skills: string[];
  timezone: string;
  githubUrl: string;
  avatarUrl?: string | null;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  profile: UserProfile | null;
}

export interface ParticipantSummary {
  id: string;
  email: string;
  role: UserRole;
  profile: {
    fullName: string;
    headline: string;
    avatarUrl?: string | null;
    skills?: string[];
  } | null;
}

export interface SessionRecord {
  id: string;
  inviteCode: string;
  title: string;
  topic: string;
  mentorId: string;
  studentId: string | null;
  status: SessionStatus;
  language: string;
  currentCode: string;
  durationMinutes: number;
  scheduledAt: string | null;
  startedAt: string | null;
  expiresAt: string | null;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
  mentor: ParticipantSummary;
  student: ParticipantSummary | null;
  _count?: {
    messages: number;
    codeSnapshots: number;
  };
}

export interface SessionMessage {
  id: string;
  sessionId: string;
  senderId: string | null;
  type: MessageType;
  content: string;
  language: string | null;
  createdAt: string;
  sender: ParticipantSummary | null;
}

export interface CodeSnapshot {
  id: string;
  sessionId: string;
  authorId: string;
  label: string;
  language: string;
  code: string;
  createdAt: string;
  author: ParticipantSummary;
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

export interface RemoteCursorState {
  userId: string;
  fullName: string;
  role: UserRole;
  position: {
    lineNumber: number;
    column: number;
  };
  selection?: {
    startLineNumber: number;
    startColumn: number;
    endLineNumber: number;
    endColumn: number;
  };
}
