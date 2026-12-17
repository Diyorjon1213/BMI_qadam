import { Router } from 'express';
import * as classController from '../controllers/class.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/students/all', requireAuth, requireRole('TEACHER', 'ADMIN'), classController.getAllStudents);
router.get('/classes', requireAuth, classController.getClasses);
router.post('/classes', requireAuth, requireRole('TEACHER', 'ADMIN'), classController.createClass);
router.post('/classes/:classId/members', requireAuth, requireRole('TEACHER', 'ADMIN'), classController.addMember);
router.delete('/classes/:classId/members/:studentId', requireAuth, requireRole('TEACHER', 'ADMIN'), classController.removeMember);
router.get('/classes/:classId/messages', requireAuth, classController.getMessages);
router.post('/classes/:classId/messages', requireAuth, classController.postMessage);
router.delete('/classes/:classId/messages/:messageId', requireAuth, classController.deleteMessage);

export default router;
