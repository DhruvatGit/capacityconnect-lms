import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import StudyMaterial from '../models/StudyMaterial.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import {
  isInstructorAssignedToCourse,
  buildInstructorOwnershipFilter,
} from './course.controller.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.md',
  '.ppt',
  '.pptx',
  '.csv',
  '.png',
  '.jpg',
  '.jpeg',
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ensureMaterialsSeeded = async () => {
  // No-op stub preserved for server.js compatibility; migration binds legacy docs
};

function sanitizeFileName(rawName) {
  const base = path.basename(String(rawName || 'document')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || 'document';
}

function serializeMaterial(mat) {
  const obj = typeof mat.toObject === 'function' ? mat.toObject() : { ...mat };
  return {
    ...obj,
    hasFile: Boolean(obj.storedFileName),
    downloadUrl: obj.storedFileName ? `/api/materials/${obj._id}/download` : '',
  };
}

/**
 * GET /api/materials
 * Organization-scoped study materials:
 * - Admin: all materials in organization
 * - Instructor: materials for courses assigned to instructor
 * - Learner: materials for published courses learner is enrolled in
 */
export const getMaterials = async (req, res, next) => {
  try {
    const { courseId, id, _id, topic } = req.query;
    const requestedCourseId = courseId || id || _id;
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const userObjId = new mongoose.Types.ObjectId(req.user.userId);

    const filter = { organizationId: orgId };

    if (req.user.role === 'learner') {
      const enrollments = await Enrollment.find({
        organizationId: orgId,
        learnerId: userObjId,
      })
        .select('courseId')
        .lean();

      const enrolledIds = enrollments.map((e) => e.courseId);
      const publishedCourses = await Course.find({
        organizationId: orgId,
        _id: { $in: enrolledIds },
        isPublished: true,
      })
        .select('_id')
        .lean();

      const allowedCourseIds = publishedCourses.map((c) => String(c._id));
      if (requestedCourseId && requestedCourseId !== 'all') {
        if (!allowedCourseIds.includes(String(requestedCourseId))) {
          return res.status(200).json({ success: true, count: 0, data: [] });
        }
        filter.courseId = String(requestedCourseId);
      } else {
        filter.courseId = { $in: allowedCourseIds };
      }
    } else if (req.user.role === 'instructor') {
      const assignedCourses = await Course.find({
        organizationId: orgId,
        ...buildInstructorOwnershipFilter(req.user.userId, req.user.email, {
          includeLegacyAssigned: true,
        }),
      })
        .select('_id')
        .lean();

      const allowedCourseIds = assignedCourses.map((c) => String(c._id));
      if (requestedCourseId && requestedCourseId !== 'all') {
        if (!allowedCourseIds.includes(String(requestedCourseId))) {
          return res.status(200).json({ success: true, count: 0, data: [] });
        }
        filter.courseId = String(requestedCourseId);
      } else {
        filter.courseId = { $in: allowedCourseIds };
      }
    } else if (requestedCourseId && requestedCourseId !== 'all') {
      filter.courseId = String(requestedCourseId);
    }

    if (topic) {
      filter.topic = { $regex: topic, $options: 'i' };
    }

    const materials = await StudyMaterial.find(filter).sort({ createdAt: -1 });
    const serialized = materials.map(serializeMaterial);

    return res.status(200).json({
      success: true,
      count: serialized.length,
      data: serialized,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/materials
 * Creates study material (notes, links, video links, or uploaded PDF/document)
 * strictly scoped to organization and course ownership/assignment.
 */
export const createMaterial = async (req, res, next) => {
  try {
    const {
      title,
      courseId,
      id,
      _id,
      topic,
      type = 'lecture_notes',
      content = '',
      summary = '',
      notes = '',
      resourceUrl = '',
      durationMinutes = 15,
      fileName = '',
      fileData = '',
      mimeType = '',
    } = req.body;

    const rawCourseId =
      (courseId && typeof courseId === 'object' ? courseId._id || courseId.id : courseId) ||
      id ||
      _id;

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Material title is required' });
    }
    if (!rawCourseId || !mongoose.Types.ObjectId.isValid(rawCourseId)) {
      return res.status(400).json({ success: false, message: 'A valid course selection is required' });
    }
    if (typeof topic !== 'string' || !topic.trim()) {
      return res.status(400).json({ success: false, message: 'Topic tag is required' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const course = await Course.findOne({ _id: rawCourseId, organizationId: orgId });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found in your organization',
      });
    }

    if (
      req.user.role === 'instructor' &&
      !isInstructorAssignedToCourse(course, req.user.userId)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not assigned to manage materials for this course.',
      });
    }

    let safeOriginalFileName = '';
    let storedFileName = '';
    let resolvedMimeType = '';
    let fileSize = 0;

    // Optional uploaded document/PDF via base64 payload
    if (fileData && typeof fileData === 'string') {
      safeOriginalFileName = sanitizeFileName(fileName || 'material.pdf');
      const ext = path.extname(safeOriginalFileName).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return res.status(400).json({
          success: false,
          message: `Unsupported file type "${ext}". Allowed: PDF, DOC, DOCX, TXT, MD, PPT, PPTX, CSV, PNG, JPG.`,
        });
      }

      const base64Body = fileData.includes(';base64,')
        ? fileData.split(';base64,')[1]
        : fileData;

      const buffer = Buffer.from(base64Body, 'base64');
      if (!buffer.length) {
        return res.status(400).json({ success: false, message: 'Uploaded file is empty' });
      }
      if (buffer.length > MAX_UPLOAD_BYTES) {
        return res.status(400).json({
          success: false,
          message: 'Uploaded file exceeds the 10 MB limit',
        });
      }

      const orgUploadDir = path.join(UPLOAD_ROOT, req.user.organizationId);
      await fs.mkdir(orgUploadDir, { recursive: true });

      storedFileName = `${Date.now()}-${crypto.randomUUID()}-${safeOriginalFileName}`;
      const targetPath = path.resolve(orgUploadDir, storedFileName);
      if (!targetPath.startsWith(UPLOAD_ROOT)) {
        return res.status(400).json({ success: false, message: 'Invalid file path' });
      }

      await fs.writeFile(targetPath, buffer);
      resolvedMimeType = String(mimeType || 'application/octet-stream');
      fileSize = buffer.length;
    }

    const resolvedContent = String(content || summary || notes || '').trim();

    const created = await StudyMaterial.create({
      title: title.trim(),
      courseId: String(course._id),
      courseTitle: course.title,
      topic: topic.trim(),
      type,
      content: resolvedContent,
      resourceUrl: String(resourceUrl || '').trim(),
      fileName: safeOriginalFileName,
      storedFileName,
      mimeType: resolvedMimeType,
      fileSize,
      durationMinutes: Math.max(1, Number(durationMinutes) || 15),
      createdBy: req.user.name,
      createdById: new mongoose.Types.ObjectId(req.user.userId),
      organizationId: orgId,
    });

    return res.status(201).json({
      success: true,
      message: 'Study material added successfully',
      data: serializeMaterial(created),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/materials/:id/download
 * Authenticated, organization-scoped and enrollment/assignment-checked file download.
 */
export const downloadMaterial = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Material not found' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const material = await StudyMaterial.findOne({ _id: id, organizationId: orgId });

    if (!material) {
      return res.status(404).json({ success: false, message: 'Material not found in your organization' });
    }

    if (!material.storedFileName) {
      return res.status(404).json({ success: false, message: 'No downloadable file attached to this material' });
    }

    // Verify course access permissions
    if (req.user.role === 'learner') {
      const course = await Course.findOne({
        _id: material.courseId,
        organizationId: orgId,
        isPublished: true,
      });
      const enrollment = course
        ? await Enrollment.findOne({
            organizationId: orgId,
            courseId: course._id,
            learnerId: new mongoose.Types.ObjectId(req.user.userId),
          })
        : null;
      if (!enrollment) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You must be enrolled in this course to download materials.',
        });
      }
    } else if (req.user.role === 'instructor') {
      const course = await Course.findOne({ _id: material.courseId, organizationId: orgId });
      if (!course || !isInstructorAssignedToCourse(course, req.user.userId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not assigned to this course.',
        });
      }
    }

    const filePath = path.resolve(
      UPLOAD_ROOT,
      req.user.organizationId,
      path.basename(material.storedFileName)
    );
    if (!filePath.startsWith(UPLOAD_ROOT)) {
      return res.status(400).json({ success: false, message: 'Invalid file location' });
    }

    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({ success: false, message: 'File missing on server storage' });
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (material.mimeType) {
      res.setHeader('Content-Type', material.mimeType);
    }
    const downloadName = sanitizeFileName(material.fileName || 'study-material');
    return res.download(filePath, downloadName);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/materials/:id
 * Organization-scoped + course assignment verified.
 */
export const deleteMaterial = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid material ID' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const material = await StudyMaterial.findOne({ _id: id, organizationId: orgId });

    if (!material) {
      return res.status(404).json({ success: false, message: 'Study material not found' });
    }

    if (req.user.role === 'instructor') {
      const course = await Course.findOne({ _id: material.courseId, organizationId: orgId });
      if (!course || !isInstructorAssignedToCourse(course, req.user.userId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not assigned to manage this course.',
        });
      }
    }

    if (material.storedFileName) {
      const filePath = path.resolve(
        UPLOAD_ROOT,
        req.user.organizationId,
        path.basename(material.storedFileName)
      );
      if (filePath.startsWith(UPLOAD_ROOT)) {
        await fs.unlink(filePath).catch(() => {});
      }
    }

    await StudyMaterial.deleteOne({ _id: id, organizationId: orgId });

    return res.status(200).json({ success: true, message: 'Study material removed' });
  } catch (error) {
    next(error);
  }
};
