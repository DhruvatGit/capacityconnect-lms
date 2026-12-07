import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import {
  listUsers,
  createUser,
  updateUser,
  deactivateUser,
  activateUser,
  deleteUser,
} from '../controllers/user.controller.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', listUsers);
router.post('/', createUser);
router.put('/:id', updateUser);
router.patch('/:id/deactivate', deactivateUser);
router.patch('/:id/activate', activateUser);
router.delete('/:id', deleteUser);

export default router;
