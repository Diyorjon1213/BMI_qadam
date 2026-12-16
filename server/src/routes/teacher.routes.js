import { Router } from 'express';
import * as teacherController from '../controllers/teacher.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/dashboard', requireAuth, requireRole('TEACHER', 'ADMIN'), teacherController.dashboard);
router.patch('/assessments/:id', requireAuth, requireRole('TEACHER', 'ADMIN'), teacherController.updateGrade);

export default router;
