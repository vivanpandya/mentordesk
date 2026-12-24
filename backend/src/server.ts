import http from 'http';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { createApp } from './app';
import { createRealtimeServer } from './socket';
import { startSessionTimeoutWorker } from './services/sessionTimeout';

/**
 * Connects PostgreSQL, initializes HTTP and Socket.io transports, starts the
 * session timeout monitor, and registers graceful SIGINT/SIGTERM shutdown hooks.
 */
async function bootstrap() {
  await prisma.$connect();

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = createRealtimeServer(httpServer);
  app.set('io', io);

  const timeoutWorker = startSessionTimeoutWorker(io);

  httpServer.listen(env.PORT, () => {
    console.log(`MentorDesk backend listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    console.log('Shutting down MentorDesk backend...');
    clearInterval(timeoutWorker);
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
