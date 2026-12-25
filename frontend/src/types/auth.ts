export type UserRole = 'MENTOR' | 'STUDENT';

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

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  headline?: string;
  skills?: string[];
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ProfileUpdatePayload {
  fullName: string;
  headline: string;
  bio: string;
  skills: string[];
  timezone: string;
  githubUrl: string;
}
