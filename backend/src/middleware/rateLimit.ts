import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env';

const skipInTests = () => env.NODE_ENV === 'test';

/** Rate limiter protecting credential authentication and password-reset endpoints. */
export const authRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX_AUTH,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTests,
  message: {
    error: 'Too many authentication attempts. Please wait a few minutes before retrying.',
    code: 'RATE_LIMITED',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: env.RATE_LIMIT_MAX_API,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: (req) => skipInTests() || req.path === '/health',
  message: {
    error: 'Too many API requests. Please slow down and try again.',
    code: 'RATE_LIMITED',
  },
});

export const sessionMutationLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTests,
  message: {
    error: 'Too many session operations in a short window. Please retry shortly.',
    code: 'RATE_LIMITED',
  },
});
