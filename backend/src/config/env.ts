import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_ORIGIN: z.string().default('http://localhost:3000'),
  FRONTEND_URL: z.string().optional().default(''),
  SESSION_TIMEOUT_CHECK_MS: z.coerce.number().default(30000),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_AUTH: z.coerce.number().default(20),
  RATE_LIMIT_MAX_API: z.coerce.number().default(120),
  RESEND_API_KEY: z.string().optional().default('').transform((v) => v.trim()),
  SMTP_HOST: z.string().optional().default('').transform((v) => v.trim()),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v.trim().toLowerCase() === 'true'),
  SMTP_USER: z.string().optional().default('').transform((v) => v.trim()),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z
    .string()
    .optional()
    .default('MentorDesk <no-reply@mentordesk.dev>')
    .transform((v) => v.trim()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (env.NODE_ENV === 'production') {
  const isWeakSecret =
    env.JWT_SECRET.length < 32 ||
    env.JWT_SECRET.includes('local-dev-secret') ||
    env.JWT_SECRET.includes('replace-with');
  if (isWeakSecret) {
    console.error('Production startup blocked: JWT_SECRET must be a strong random secret (>= 32 chars).');
    process.exit(1);
  }
}

export const allowedOrigins = env.CLIENT_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export function resolveFrontendOrigin(requestOrigin?: string): string {
  if (env.FRONTEND_URL) {
    return env.FRONTEND_URL.replace(/\/+$/, '');
  }
  if (requestOrigin && !requestOrigin.includes('*')) {
    return requestOrigin.replace(/\/+$/, '');
  }
  const nonWildcard = allowedOrigins.find((o) => !o.includes('*'));
  return (nonWildcard || 'http://localhost:3000').replace(/\/+$/, '');
}
