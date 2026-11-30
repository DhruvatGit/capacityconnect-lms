import { Router } from 'express';
import {
  getTopicAnalytics,
  getAnalyticsSummary,
  recordPracticeAttempt,
  getInstructorAnalytics,
} from '../controllers/analytics.controller.js';

const router = Router();

router.get('/topics', getTopicAnalytics);
router.get('/summary', getAnalyticsSummary);
router.get('/instructor', getInstructorAnalytics);
router.post('/practice', recordPracticeAttempt);

export default router;
