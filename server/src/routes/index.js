import { Router } from 'express';
import { env } from '../config/env.js';
import authRoutes from './auth.routes.js';
import profileRoutes from './profile.routes.js';
import courseRoutes from './course.routes.js';
import aiRoutes from './ai.routes.js';
import classRoutes from './class.routes.js';
import videoRoutes from './video.routes.js';
import assessmentRoutes from './assessment.routes.js';
import teacherRoutes from './teacher.routes.js';
import adminRoutes from './admin.routes.js';
import projectRoutes from './project.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'QADAM Scratch Platform API',
    aiMode: env.GEMINI_API_KEY ? 'gemini' : 'local',
    demoLoginEnabled: env.ENABLE_DEMO_LOGIN,
    targetGrade: env.TARGET_GRADE,
  });
});

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/ai', aiRoutes);
router.use('/videos', videoRoutes);
router.use('/teacher', teacherRoutes);
router.use('/admin', adminRoutes);
router.use('/', courseRoutes);
router.use('/', classRoutes);
router.use('/', assessmentRoutes);
router.use('/', projectRoutes);

export default router;
