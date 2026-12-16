import { Router } from 'express';
import * as adminController from '../controllers/admin.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/overview', requireAuth, requireRole('ADMIN'), adminController.overview);
router.post('/users', requireAuth, requireRole('ADMIN'), adminController.createUser);
router.patch('/users/:id', requireAuth, requireRole('ADMIN'), adminController.updateUser);
router.post('/clear-demo', requireAuth, requireRole('ADMIN'), adminController.clearDemo);

export default router;
