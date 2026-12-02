import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import {
  listEnrollments,
  enrollLearner,
  removeEnrollment,
  toggleLessonCompletion,
} from '../controllers/enrollment.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', authorize('admin', 'instructor', 'learner'), listEnrollments);
router.post('/', authorize('admin'), enrollLearner);
router.delete('/:id', authorize('admin'), removeEnrollment);
router.post('/:courseId/lessons/:lessonId/toggle', authorize('learner'), toggleLessonCompletion);

export default router;
