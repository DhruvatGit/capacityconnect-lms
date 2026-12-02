import { Router } from 'express';
import {
  getTopicAnalytics,
  getAnalyticsSummary,
  getInstructorAnalytics,
  getAdminAnalytics,
} from '../controllers/analytics.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/topics', getTopicAnalytics);
router.get('/summary', getAnalyticsSummary);
router.get('/instructor', authorize('admin', 'instructor'), getInstructorAnalytics);
router.get('/admin', authorize('admin'), getAdminAnalytics);

export default router;
