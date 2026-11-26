import { Router } from 'express';
import {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  triggerSeedCourses,
} from '../controllers/course.controller.js';

const router = Router();

// Courses collection routes
router.get('/', getCourses);
router.post('/', createCourse);
router.post('/seed', triggerSeedCourses);

// Single course routes
router.get('/:id', getCourseById);
router.put('/:id', updateCourse);
router.delete('/:id', deleteCourse);

export default router;

