import { Router } from 'express';
import {
  getQuizzes,
  getQuizById,
  createQuiz,
  deleteQuiz,
  submitQuiz,
  getQuizAttempts,
} from '../controllers/quiz.controller.js';

const router = Router();

router.get('/', getQuizzes);
router.post('/', createQuiz);
router.get('/attempts/all', getQuizAttempts);
router.get('/:id', getQuizById);
router.delete('/:id', deleteQuiz);
router.post('/:id/submit', submitQuiz);
router.post('/:id/attempt', submitQuiz);

export default router;
