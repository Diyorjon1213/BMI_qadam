import { Router } from 'express';
import * as aiController from '../controllers/ai.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { aiLimiter } from '../middlewares/rateLimit.middleware.js';

const router = Router();

router.post('/advice', requireAuth, aiLimiter, aiController.advice);
router.post('/chat', requireAuth, aiLimiter, aiController.chat);

export default router;
