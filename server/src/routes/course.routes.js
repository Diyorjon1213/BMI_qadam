import { Router } from 'express';
import * as courseController from '../controllers/course.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/modules', requireAuth, courseController.getModules);
router.post('/lessons/:lessonId/video-complete', requireAuth, courseController.completeVideo);
router.patch('/lessons/:lessonId/video', requireAuth, requireRole('TEACHER', 'ADMIN'), courseController.patchLessonVideo);
router.post('/tasks/:taskId/submit', requireAuth, courseController.submitTask);

export default router;
