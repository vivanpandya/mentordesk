import { UserRole } from './auth';

export type SessionStatus = 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'EXPIRED';

export type MessageType = 'TEXT' | 'CODE_SNIPPET' | 'SYSTEM';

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
