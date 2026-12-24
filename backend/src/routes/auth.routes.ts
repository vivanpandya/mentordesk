import crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { signAuthToken } from '../lib/jwt';
import { isEmailConfigured, sendPasswordResetEmail } from '../lib/mailer';
import { requireAuth } from '../middleware/auth';
import { authRateLimiter } from '../middleware/rateLimit';
import { AppError } from '../middleware/error';
import { env, resolveFrontendOrigin } from '../config/env';

const router = Router();

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .refine((val) => /[A-Za-z]/.test(val) && /[0-9]/.test(val), {
    message: 'Password must contain at least one letter and one number',
  });

const registerSchema = z.object({
  email: z.string().email('Please enter a valid email address').max(160).transform((v) => v.toLowerCase().trim()),
  password: passwordSchema,
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(80).trim(),
  role: z.enum(['MENTOR', 'STUDENT']),
  headline: z.string().max(140).optional().default('').transform((v) => v.trim()),
  skills: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
});

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address').max(160).transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required').max(128),
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address').max(160).transform((v) => v.toLowerCase().trim()),
});

const resetPasswordSchema = z.object({
  token: z.string().min(32, 'Invalid reset token').max(256).trim(),
  password: passwordSchema,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: passwordSchema,
});

const profileUpdateSchema = z.object({
  fullName: z.string().min(2).max(80).trim(),
  headline: z.string().max(140).optional().default('').transform((v) => v.trim()),
  bio: z.string().max(1000).optional().default('').transform((v) => v.trim()),
  skills: z.array(z.string().trim().min(1).max(40)).max(15).optional().default([]),
  timezone: z.string().max(64).optional().default('UTC').transform((v) => v.trim()),
  githubUrl: z
    .string()
    .max(255)
    .optional()
    .default('')
    .transform((v) => v.trim())
    .refine((val) => val === '' || /^https?:\/\/.+/.test(val), {
      message: 'GitHub URL must start with http:// or https://',
    }),
});

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: (env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

router.post('/register', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const rounds = env.NODE_ENV === 'production' ? 12 : 10;
    const passwordHash = await bcrypt.hash(data.password, rounds);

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

    res.cookie('mentordesk_token', token, cookieOptions());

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

router.post('/login', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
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

    res.cookie('mentordesk_token', token, cookieOptions());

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

router.post('/forgot-password', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const emailReady = isEmailConfigured();

    if (env.NODE_ENV === 'production' && !emailReady) {
      throw new AppError(
        'Email delivery is not configured on this server. Configure RESEND_API_KEY or SMTP settings to send reset links.',
        503,
        'EMAIL_NOT_CONFIGURED'
      );
    }

    const genericResponse = {
      ok: true,
      message: 'If an account exists for that email address, a password reset link has been sent.',
    };

    const user = await prisma.user.findUnique({
      where: { email },
      include: { profile: true },
    });

    if (!user) {
      res.json(genericResponse);
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({
        where: { userId: user.id, usedAt: null },
      }),
      prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      }),
    ]);

    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const frontendOrigin = resolveFrontendOrigin(originHeader);
    const resetUrl = `${frontendOrigin}/reset-password?token=${rawToken}`;

    if (emailReady) {
      try {
        await sendPasswordResetEmail({
          to: user.email,
          fullName: user.profile?.fullName ?? user.email,
          resetUrl,
        });
      } catch (mailErr) {
        await prisma.passwordResetToken
          .deleteMany({ where: { userId: user.id, usedAt: null } })
          .catch(() => {});
        const code =
          mailErr && typeof mailErr === 'object' && 'code' in mailErr
            ? String((mailErr as { code?: unknown }).code)
            : 'UNKNOWN';
        const message = mailErr instanceof Error ? mailErr.message : String(mailErr);
        console.error('[MentorDesk Email Delivery Failed]', { code, message });
        throw new AppError(
          'Unable to send reset email right now. Please verify SMTP settings or port access in server logs.',
          502,
          'EMAIL_DELIVERY_FAILED'
        );
      }
      res.json(genericResponse);
      return;
    }

    /**
     * Non-production fallback when external SMTP/Resend transport is disabled;
     * raw reset tokens are never persisted in plaintext or emitted to server logs.
     */
    res.json({
      ...genericResponse,
      ...(env.NODE_ENV !== 'production' ? { devResetUrl: resetUrl } : {}),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token, password } = resetPasswordSchema.parse(req.body);
    const tokenHash = hashResetToken(token);

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt !== null || record.expiresAt.getTime() <= Date.now()) {
      throw new AppError(
        'This password reset link is invalid or has expired. Please request a new one.',
        400,
        'INVALID_OR_EXPIRED_TOKEN'
      );
    }

    const rounds = env.NODE_ENV === 'production' ? 12 : 10;
    const passwordHash = await bcrypt.hash(password, rounds);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.passwordResetToken.deleteMany({
        where: { userId: record.userId, id: { not: record.id }, usedAt: null },
      }),
    ]);

    res.json({
      ok: true,
      message: 'Password updated successfully. You can now sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/change-password',
  requireAuth,
  authRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
      if (currentPassword === newPassword) {
        throw new AppError(
          'New password must be different from your current password',
          400,
          'SAME_PASSWORD'
        );
      }

      const user = await prisma.user.findUnique({
        where: { id: req.user!.id },
      });
      if (!user) {
        throw new AppError('User account not found', 404, 'USER_NOT_FOUND');
      }

      const validCurrent = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!validCurrent) {
        throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
      }

      const rounds = env.NODE_ENV === 'production' ? 12 : 10;
      const passwordHash = await bcrypt.hash(newPassword, rounds);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { passwordHash },
        }),
        prisma.passwordResetToken.deleteMany({
          where: { userId: user.id },
        }),
      ]);

      res.json({ ok: true, message: 'Password updated successfully.' });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', (_req: Request, res: Response) => {
  res.clearCookie('mentordesk_token', {
    httpOnly: true,
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: env.NODE_ENV === 'production',
  });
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
