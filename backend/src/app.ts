import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { allowedOrigins, env } from './config/env';
import healthRoutes from './routes/health.routes';
import authRoutes from './routes/auth.routes';
import sessionRoutes from './routes/session.routes';
import { errorHandler, notFoundHandler } from './middleware/error';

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

  const normalizedOrigins = allowedOrigins.map((o) => o.replace(/\/+$/, ''));

  app.use(
    cors({
      origin: (origin, callback) => {
        const cleanOrigin = origin?.replace(/\/+$/, '');
        if (!cleanOrigin || normalizedOrigins.includes(cleanOrigin) || normalizedOrigins.includes('*')) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS blocked origin: ${origin}`));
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
