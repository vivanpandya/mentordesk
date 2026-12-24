import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env';
import { isOriginAllowed } from './lib/cors';
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import sessionRoutes from './routes/session.routes';
import { apiRateLimiter } from './middleware/rateLimit';
import { AppError, errorHandler, notFoundHandler } from './middleware/error';

/**
 * Constructs the Express application with Helmet security headers, strict CORS
 * origin validation, payload size bounds, cookie parsing, and API rate limiting.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts: env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
  );

  app.use(
    cors({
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
    })
  );

  app.use(express.json({ limit: '512kb' }));
  app.use(cookieParser());
  app.use('/api', apiRateLimiter);

  app.get('/', (_req, res) => {
    res.json({
      name: 'MentorDesk API',
      version: '1.0.0',
      docs: '/api/health',
    });
  });

  app.use('/api', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/sessions', sessionRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
