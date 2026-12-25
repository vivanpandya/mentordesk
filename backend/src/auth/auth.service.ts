import bcrypt from 'bcryptjs';
import { CookieOptions } from 'express';
import { UserRole } from '@prisma/client';
import { env } from '../config/env';
import { signAuthToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/error.middleware';
import {
  AuthenticatedUser,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '../types';

export const AUTH_COOKIE_NAME = 'mentordesk_token';

/**
 * Builds consistent HTTP-only cookie attributes matched to production vs local HTTP mode.
 */
export function buildAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

/**
 * Maps a persisted Prisma user + profile record to the safe public response projection.
 */
export function toPublicUser(user: {
  id: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
  profile: AuthenticatedUser['profile'];
}): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    profile: user.profile,
  };
}

/**
 * Registers a mentor or student account with hashed credentials and an initial profile.
 */
export async function registerUser(input: RegisterInput): Promise<{
  token: string;
  user: AuthenticatedUser;
}> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const rounds = env.NODE_ENV === 'production' ? 12 : 10;
  const passwordHash = await bcrypt.hash(input.password, rounds);

  const created = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      role: input.role as UserRole,
      profile: {
        create: {
          fullName: input.fullName,
          headline:
            input.headline ||
            (input.role === 'MENTOR' ? 'Technical Mentor' : 'Engineering Student'),
          skills: input.skills ?? [],
        },
      },
    },
    include: { profile: true },
  });

  const token = signAuthToken({
    sub: created.id,
    email: created.email,
    role: created.role,
    fullName: created.profile?.fullName ?? input.fullName,
  });

  return { token, user: toPublicUser(created) };
}

/**
 * Verifies user email/password credentials and issues a signed JWT access token.
 */
export async function authenticateUser(input: LoginInput): Promise<{
  token: string;
  user: AuthenticatedUser;
}> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    include: { profile: true },
  });

  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const validPassword = await bcrypt.compare(input.password, user.passwordHash);
  if (!validPassword) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    fullName: user.profile?.fullName ?? user.email,
  });

  return { token, user: toPublicUser(user) };
}

/**
 * Creates or updates the editable profile fields belonging to the authenticated user.
 */
export async function updateUserProfile(
  user: AuthenticatedUser,
  input: UpdateProfileInput
): Promise<AuthenticatedUser> {
  const profile = await prisma.profile.upsert({
    where: { userId: user.id },
    update: {
      fullName: input.fullName,
      headline: input.headline,
      bio: input.bio,
      skills: input.skills,
      timezone: input.timezone,
      githubUrl: input.githubUrl,
    },
    create: {
      userId: user.id,
      fullName: input.fullName,
      headline: input.headline,
      bio: input.bio,
      skills: input.skills,
      timezone: input.timezone,
      githubUrl: input.githubUrl,
    },
  });

  return {
    ...user,
    profile,
  };
}
