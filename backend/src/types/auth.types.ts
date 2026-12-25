import { UserRole } from '@prisma/client';

/**
 * Safe public profile projection attached to authenticated requests and JSON payloads.
 */
export interface UserProfileSummary {
  id?: string;
  userId?: string;
  fullName: string;
  headline: string;
  bio?: string;
  avatarUrl: string | null;
  skills: string[];
  timezone?: string;
  githubUrl?: string;
}

/**
 * Authenticated user model hydrated by `requireAuth` and auth endpoints.
 */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
  profile: UserProfileSummary | null;
}

/**
 * JWT claims embedded in MentorDesk access tokens.
 */
export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  fullName: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
  role: 'MENTOR' | 'STUDENT';
  headline?: string;
  skills?: string[];
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  fullName: string;
  headline: string;
  bio: string;
  skills: string[];
  timezone: string;
  githubUrl: string;
}
