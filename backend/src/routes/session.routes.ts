import { UserRole } from '@prisma/client';
import { Router } from 'express';
import * as sessionController from '../controllers/session.controller';
import { requireAuth, requireRole, sessionMutationLimiter } from '../middlewares';

const router = Router();

router.get('/', requireAuth, sessionController.listSessions);
router.post(
  '/',
  requireAuth,
  requireRole(UserRole.MENTOR),
  sessionMutationLimiter,
  sessionController.createSession
);
router.post('/join', requireAuth, sessionMutationLimiter, sessionController.joinSession);
router.get('/:idOrCode', requireAuth, sessionController.getSession);

router.post('/:id/start', requireAuth, requireRole(UserRole.MENTOR), sessionController.startSession);
router.post('/:id/extend', requireAuth, requireRole(UserRole.MENTOR), sessionController.extendSession);
router.post('/:id/end', requireAuth, requireRole(UserRole.MENTOR), sessionController.endSession);
router.delete('/:id', requireAuth, requireRole(UserRole.MENTOR), sessionController.removeSession);

router.get('/:id/messages', requireAuth, sessionController.getMessages);
router.get('/:id/snapshots', requireAuth, sessionController.getSnapshots);
router.post('/:id/snapshots', requireAuth, sessionMutationLimiter, sessionController.createSnapshot);
router.post('/:id/snapshots/:snapshotId/restore', requireAuth, sessionController.restoreSnapshot);

export default router;
