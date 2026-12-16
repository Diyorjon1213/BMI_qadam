import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { authLimiter } from '../middlewares/rateLimit.middleware.js';

const router = Router();

router.post('/login', authLimiter, authController.login);
router.post('/demo', authLimiter, authController.demo);
router.post('/register', authLimiter, authController.register);
router.get('/me', requireAuth, authController.me);

export default router;
