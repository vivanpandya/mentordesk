import { NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { verifyAuthToken } from '../lib/jwt';
import { AppError } from './error';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  profile: {
    id: string;
    fullName: string;
    headline: string;
    bio: string;
    skills: string[];
    timezone: string;
    githubUrl: string;
    avatarUrl: string | null;
  } | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.mentordesk_token;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new AppError('Invalid or expired authentication token', 401, 'INVALID_TOKEN');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: true },
    });

    if (!user) {
      throw new AppError('User account no longer exists', 401, 'UNAUTHORIZED');
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      profile: user.profile
        ? {
            id: user.profile.id,
            fullName: user.profile.fullName,
            headline: user.profile.headline,
            bio: user.profile.bio,
            skills: user.profile.skills,
            timezone: user.profile.timezone,
            githubUrl: user.profile.githubUrl,
            avatarUrl: user.profile.avatarUrl,
          }
        : null,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          `This action requires role: ${roles.join(' or ')}`,
          403,
          'FORBIDDEN_ROLE'
        )
      );
      return;
    }
    next();
  };
}
