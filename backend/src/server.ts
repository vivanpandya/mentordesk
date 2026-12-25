import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { createRealtimeServer } from './socket';
import { startSessionTimeoutWorker } from './workers/sessionTimeout.worker';

/**
 * Connects PostgreSQL, initializes HTTP and Socket.io transports, starts the
 * background session expiration worker, and registers SIGINT/SIGTERM hooks.
 */
async function bootstrap() {
  await prisma.$connect();

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = createRealtimeServer(httpServer);
  app.set('io', io);

  const stopTimeoutWorker = startSessionTimeoutWorker(io);

  httpServer.listen(env.PORT, () => {
    console.log(`MentorDesk backend listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    console.log('Shutting down MentorDesk backend...');
    stopTimeoutWorker();
    io.close();
    httpServer.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

bootstrap().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
