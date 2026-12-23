import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { signAuthToken } from '../lib/jwt';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/error';
import { env } from '../config/env';

const router = Router();

const registerSchema = z.object({
  email: z.string().email('Please enter a valid email address').transform((v) => v.toLowerCase().trim()),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(80).trim(),
  role: z.enum(['MENTOR', 'STUDENT']),
  headline: z.string().max(140).optional().default(''),
  skills: z.array(z.string().max(40)).max(12).optional().default([]),
});

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address').transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required'),
});

const profileUpdateSchema = z.object({
  fullName: z.string().min(2).max(80).trim(),
  headline: z.string().max(140).optional().default(''),
  bio: z.string().max(1000).optional().default(''),
  skills: z.array(z.string().trim().min(1).max(40)).max(15).optional().default([]),
  timezone: z.string().max(64).optional().default('UTC'),
  githubUrl: z
    .string()
    .max(255)
    .optional()
    .default('')
    .refine((val) => val === '' || /^https?:\/\/.+/.test(val), {
      message: 'GitHub URL must start with http:// or https://',
    }),
});

function setTokenCookie(res: Response, token: string) {
  res.cookie('mentordesk_token', token, {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        role: data.role as UserRole,
        profile: {
          create: {
            fullName: data.fullName,
            headline:
              data.headline ||
              (data.role === 'MENTOR' ? 'Technical Mentor' : 'Engineering Student'),
            skills: data.skills,
          },
        },
      },
      include: { profile: true },
    });

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.profile?.fullName ?? data.fullName,
    });

    setTokenCookie(res, token);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile: user.profile,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: { profile: true },
    });

    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const validPassword = await bcrypt.compare(data.password, user.passwordHash);
    if (!validPassword) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      fullName: user.profile?.fullName ?? user.email,
    });

    setTokenCookie(res, token);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        profile: user.profile,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie('mentordesk_token');
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.user });
});

router.put('/profile', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = profileUpdateSchema.parse(req.body);
    const userId = req.user!.id;

    const profile = await prisma.profile.upsert({
      where: { userId },
      update: {
        fullName: data.fullName,
        headline: data.headline,
        bio: data.bio,
        skills: data.skills,
        timezone: data.timezone,
        githubUrl: data.githubUrl,
      },
      create: {
        userId,
        fullName: data.fullName,
        headline: data.headline,
        bio: data.bio,
        skills: data.skills,
        timezone: data.timezone,
        githubUrl: data.githubUrl,
      },
    });

    res.json({
      user: {
        ...req.user!,
        profile,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
