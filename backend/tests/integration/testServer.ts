import http from 'http';
import { createApp } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { createRealtimeServer } from '../../src/socket';

export interface IntegrationTestContext {
  baseUrl: string;
  close: () => Promise<void>;
}

/**
 * Boots an isolated in-process HTTP + Socket.io instance bound to an ephemeral loopback port
 * connected to PostgreSQL for end-to-end Supertest and Socket.io client verification.
 */
export async function startIntegrationServer(): Promise<IntegrationTestContext> {
  await prisma.$connect();
  const app = createApp();
  const httpServer = http.createServer(app);
  const io = createRealtimeServer(httpServer);
  app.set('io', io);

  let baseUrl = '';
  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => {
      const addr = httpServer.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });

  return {
    baseUrl,
    close: async () => {
      io.close();
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
      await prisma.$disconnect();
    },
  };
}
