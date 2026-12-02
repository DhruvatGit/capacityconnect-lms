import { Router } from 'express';
import {
  getQuizzes,
  getQuizById,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  submitQuiz,
  getQuizAttempts,
  getAiStatus,
  generateAiQuizDraft,
} from '../controllers/quiz.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

// AI Draft Generation (Admin & Instructor only; never auto-publishes)
router.get('/ai-status', authorize('admin', 'instructor'), getAiStatus);
router.post('/ai-generate', authorize('admin', 'instructor'), generateAiQuizDraft);

// Attempts history
router.get('/attempts/all', getQuizAttempts);

// Quizzes CRUD & submissions
router.get('/', getQuizzes);
router.post('/', authorize('admin', 'instructor'), createQuiz);
router.get('/:id', getQuizById);
router.put('/:id', authorize('admin', 'instructor'), updateQuiz);
router.delete('/:id', authorize('admin', 'instructor'), deleteQuiz);
router.post('/:id/submit', submitQuiz);
router.post('/:id/attempt', submitQuiz);

export default router;
