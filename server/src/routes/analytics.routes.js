import { Router } from 'express';
import {
  getTopicAnalytics,
  getAnalyticsSummary,
  recordTopicProgress,
  recordPracticeAttempt,
  seedDemoAnalytics,
  getLearnerAnalytics,
} from '../controllers/analytics.controller.js';

const router = Router();

// Core analytics queries
router.get('/topics', getTopicAnalytics);
router.get('/summary', getAnalyticsSummary);
router.get('/learner', getLearnerAnalytics);

// Mutation & tracking endpoints
router.post('/progress', recordTopicProgress);
router.post('/practice', recordPracticeAttempt);
router.post('/seed', seedDemoAnalytics);

export default router;
