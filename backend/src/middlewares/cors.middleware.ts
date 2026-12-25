import cors from 'cors';
import { isOriginAllowed } from '../lib/cors';
import { AppError } from './error.middleware';

/**
 * Configures CORS origin validation with credential support and explicit error reporting
 * when an untrusted browser origin attempts cross-site requests.
 */
export const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      callback(null, true);
      return;
    }
    callback(new AppError(`CORS blocked origin: ${origin}`, 403, 'CORS_FORBIDDEN'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400,
});
