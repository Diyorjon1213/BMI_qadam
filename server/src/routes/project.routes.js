import { Router } from 'express';
import * as projectController from '../controllers/project.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/games/complete', requireAuth, projectController.completeGame);
router.get('/projects', requireAuth, projectController.listProjects);
router.post('/projects', requireAuth, projectController.saveProject);
router.get('/leaderboard', requireAuth, projectController.leaderboard);

export default router;
