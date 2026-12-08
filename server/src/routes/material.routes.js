
import { Router } from 'express';
import {
  getMaterials,
  createMaterial,
  createMaterialUploadUrl,
  downloadMaterial,
  deleteMaterial,
} from '../controllers/material.controller.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', getMaterials);

router.post(
  '/upload-url',
  authorize('admin', 'instructor'),
  createMaterialUploadUrl
);

router.post('/', authorize('admin', 'instructor'), createMaterial);
router.get('/:id/download', downloadMaterial);
router.delete('/:id', authorize('admin', 'instructor'), deleteMaterial);

export default router;
