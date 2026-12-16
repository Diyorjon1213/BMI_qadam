import { Router } from 'express';
import * as videoController from '../controllers/video.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', requireAuth, videoController.listVideos);
router.post('/', requireAuth, requireRole('TEACHER', 'ADMIN'), videoController.addVideo);
router.delete('/:id', requireAuth, requireRole('TEACHER', 'ADMIN'), videoController.removeVideo);

export default router;
