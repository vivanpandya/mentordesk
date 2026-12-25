import { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';

/**
 * Verifies API liveness and active PostgreSQL connectivity.
 */
export async function getHealthStatus(_req: Request, res: Response, next: NextFunction) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      ok: true,
      status: 'ok',
      service: 'mentordesk-api',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
}
