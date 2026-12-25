import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import {
  apiRateLimiter,
  corsMiddleware,
  errorHandler,
  notFoundHandler,
} from './middlewares';
import apiRoutes from './routes';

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
      hsts:
        env.NODE_ENV === 'production' ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
  );

  app.use(corsMiddleware);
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

  app.use('/api', apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
