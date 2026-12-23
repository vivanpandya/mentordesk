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
import { AppError, errorHandler, notFoundHandler } from './middleware/error';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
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
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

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
