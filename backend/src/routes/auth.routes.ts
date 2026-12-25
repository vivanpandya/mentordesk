import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authRateLimiter, requireAuth } from '../middlewares';

const router = Router();

router.post('/register', authRateLimiter, authController.register);
router.post('/login', authRateLimiter, authController.login);
router.post('/forgot-password', authRateLimiter, authController.forgotPassword);
router.post('/reset-password', authRateLimiter, authController.resetPassword);
router.post('/change-password', requireAuth, authRateLimiter, authController.changePassword);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.getCurrentUser);
router.put('/profile', requireAuth, authController.updateProfile);

export default router;
