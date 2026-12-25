import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env, resolveFrontendOrigin } from '../config/env';
import { prisma } from '../lib/prisma';
import { AppError } from '../middlewares/error.middleware';
import { isEmailConfigured, sendPasswordResetEmail } from '../services/mailer.service';

export const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;

/**
 * Hashes a raw password reset token with SHA-256 before database storage or lookup.
 */
export function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Constructs a one-time reset link pointing to the resolved frontend origin.
 */
export function buildResetLink(originHeader: string | undefined, rawToken: string): string {
  const frontendOrigin = resolveFrontendOrigin(originHeader);
  return `${frontendOrigin}/reset-password?token=${rawToken}`;
}

/**
 * Generates a short-lived single-use reset token and delivers instructions via configured email transport.
 * Returns identical outward confirmation whether or not an account exists to prevent email enumeration.
 */
export async function requestPasswordReset(
  email: string,
  originHeader?: string
): Promise<{ ok: true; message: string; devResetUrl?: string }> {
  const emailReady = isEmailConfigured();

  if (env.NODE_ENV === 'production' && !emailReady) {
    throw new AppError(
      'Email delivery is not configured on this server. Configure RESEND_API_KEY or SMTP settings to send reset links.',
      503,
      'EMAIL_NOT_CONFIGURED'
    );
  }

  const genericResponse = {
    ok: true as const,
    message: 'If an account exists for that email address, a password reset link has been sent.',
  };

  const user = await prisma.user.findUnique({
    where: { email },
    include: { profile: true },
  });

  if (!user) {
    return genericResponse;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(rawToken);
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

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

  const resetUrl = buildResetLink(originHeader, rawToken);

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
    return genericResponse;
  }

  return {
    ...genericResponse,
    ...(env.NODE_ENV !== 'production' ? { devResetUrl: resetUrl } : {}),
  };
}

/**
 * Validates a reset token, hashes the replacement password, and marks the token consumed atomically.
 */
export async function resetUserPassword(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = hashResetToken(rawToken);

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
  const passwordHash = await bcrypt.hash(newPassword, rounds);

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
}

/**
 * Verifies the caller's existing password before replacing credentials and revoking pending reset tokens.
 */
export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (currentPassword === newPassword) {
    throw new AppError(
      'New password must be different from your current password',
      400,
      'SAME_PASSWORD'
    );
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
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
}
