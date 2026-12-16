import { Router } from 'express';
import * as profileController from '../controllers/profile.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/', requireAuth, profileController.getProfile);
router.patch('/', requireAuth, profileController.updateProfile);

export default router;
