import { Router } from 'express';
import {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  assignInstructor,
  triggerSeedCourses,
} from '../controllers/course.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

// Courses collection routes
router.get('/', getCourses);
router.post('/', authorize('admin', 'instructor'), createCourse);
router.post('/seed', authorize('admin'), triggerSeedCourses);

// Single course routes
router.get('/:id', getCourseById);
router.put('/:id', authorize('admin', 'instructor'), updateCourse);
router.post('/:id/assign-instructor', authorize('admin'), assignInstructor);
router.delete('/:id', authorize('admin', 'instructor'), deleteCourse);

export default router;
