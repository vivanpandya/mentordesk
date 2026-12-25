import { Router } from 'express';
import authRoutes from './auth.routes';
import healthRoutes from './health.routes';
import sessionRoutes from './session.routes';

const apiRouter = Router();

apiRouter.use('/', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/sessions', sessionRoutes);

export default apiRouter;
