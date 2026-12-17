import { Router } from 'express';
import * as assessmentController from '../controllers/assessment.controller.js';
import { requireAuth, requireRole } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/assessments/questions', requireAuth, assessmentController.listQuestions);
router.get('/assessments/topics', requireAuth, assessmentController.listTopics);
router.post('/assessments/questions', requireAuth, requireRole('TEACHER', 'ADMIN'), assessmentController.addQuestion);
router.post('/assessments/submit', requireAuth, assessmentController.submitTest);
router.get('/assessments/my', requireAuth, assessmentController.mySummary);
router.post('/survey', requireAuth, assessmentController.submitSurvey);
router.get('/analytics/effectiveness', requireAuth, requireRole('TEACHER', 'ADMIN'), assessmentController.effectiveness);
router.get('/analytics/export.csv', requireAuth, requireRole('TEACHER', 'ADMIN'), assessmentController.exportCsv);

export default router;
