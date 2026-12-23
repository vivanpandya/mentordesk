import { Router } from 'express';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      service: 'mentordesk-backend',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Healthcheck DB failure:', err);
    res.status(503).json({
      status: 'degraded',
      service: 'mentordesk-backend',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
