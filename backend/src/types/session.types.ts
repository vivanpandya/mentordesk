import { SupportedLanguage } from '../lib/templates';

export interface CreateSessionInput {
  title: string;
  topic: string;
  language: SupportedLanguage;
  durationMinutes: number;
  scheduledAt?: string | null;
  starterCode?: string;
  startImmediately: boolean;
}

export interface CreateSnapshotInput {
  label: string;
  language: SupportedLanguage;
  code: string;
}

export type JoinOutcome = 'MENTOR' | 'STUDENT' | 'READ_ONLY';
