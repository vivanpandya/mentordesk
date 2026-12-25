import { z } from 'zod';
import { SUPPORTED_LANGUAGES } from './templates';

/**
 * Shared password policy enforced across registration, token reset, and account updates.
 */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .refine((val) => /[A-Za-z]/.test(val) && /[0-9]/.test(val), {
    message: 'Password must contain at least one letter and one number',
  });

const emailSchema = z
  .string()
  .trim()
  .email('Please enter a valid email address')
  .max(160)
  .transform((val) => val.toLowerCase());

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().min(2, 'Full name must be at least 2 characters').max(80).trim(),
  role: z.enum(['MENTOR', 'STUDENT']),
  headline: z
    .string()
    .max(140)
    .optional()
    .default('')
    .transform((val) => val.trim()),
  skills: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(32, 'Invalid reset token').max(256).trim(),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: passwordSchema,
});

export const profileUpdateSchema = z.object({
  fullName: z.string().min(2).max(80).trim(),
  headline: z
    .string()
    .max(140)
    .optional()
    .default('')
    .transform((val) => val.trim()),
  bio: z
    .string()
    .max(1000)
    .optional()
    .default('')
    .transform((val) => val.trim()),
  skills: z.array(z.string().trim().min(1).max(40)).max(15).optional().default([]),
  timezone: z
    .string()
    .max(64)
    .optional()
    .default('UTC')
    .transform((val) => val.trim()),
  githubUrl: z
    .string()
    .max(255)
    .optional()
    .default('')
    .transform((val) => val.trim())
    .refine((val) => val === '' || /^https?:\/\/.+/.test(val), {
      message: 'GitHub URL must start with http:// or https://',
    }),
});

export const createSessionSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(120).trim(),
  topic: z
    .string()
    .max(240)
    .optional()
    .default('')
    .transform((val) => val.trim()),
  language: z.enum(SUPPORTED_LANGUAGES).default('typescript'),
  durationMinutes: z.coerce.number().int().min(15).max(180).default(60),
  scheduledAt: z.string().datetime().optional().nullable(),
  starterCode: z.string().max(100000).optional(),
  startImmediately: z.boolean().optional().default(false),
});

export const joinSessionSchema = z.object({
  inviteCode: z.string().min(3, 'Invite code or URL is required').max(200).trim(),
});

export const extendSessionSchema = z.object({
  minutes: z.coerce.number().int().min(5).max(60).default(15),
});

export const createSnapshotSchema = z.object({
  label: z.string().min(1, 'Snapshot label is required').max(100).trim(),
  language: z.enum(SUPPORTED_LANGUAGES),
  code: z.string().max(200000),
});
