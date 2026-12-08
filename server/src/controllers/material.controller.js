import {
  issueSignedToken,
  presignUrl,
  head,
  get,
  del,
} from '@vercel/blob';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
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
const ALLOWED_MIME_TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.csv': 'text/csv',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export const ensureMaterialsSeeded = async () => {
  // No-op stub preserved for server.js compatibility; migration binds legacy docs
};

function sanitizeFileName(rawName) {
  const base = path.basename(String(rawName || 'document')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || 'document';
}

function isVercelDeployedRuntime() {
  return Boolean(process.env.VERCEL) && process.env.VERCEL_ENV !== 'development';
}

/**
 * Resolves @vercel/blob authentication options.
 * Explicitly prefers BLOB_READ_WRITE_TOKEN when configured so @vercel/blob
 * does not attempt local/development OIDC authentication when a linked .vercel
 * directory or VERCEL_OIDC_TOKEN is present.
 */
function getBlobAuthOptions() {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (token) {
    return { token };
  }

  const storeId = (
    process.env.PRIVATE_BLOB_BLOB_STORE_ID_STORE_ID ||
    process.env.BLOB_STORE_ID ||
    ''
  ).trim();

  if (storeId && isVercelDeployedRuntime()) {
    return { storeId };
  }

  return null;
}

function isBlobOidcDevelopmentError(error) {
  const message = String(error?.message || '');
  return (
    error?.name === 'BlobOidcEnvironmentNotAllowedError' ||
    (message.includes('OIDC is enabled for this project') && message.includes('development'))
  );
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
 * POST /api/materials/upload-url
 * Generates a short-lived URL for direct upload to private Vercel Blob.
 */
export const createMaterialUploadUrl = async (req, res, next) => {
  try {
    const { courseId, fileName, fileSize } = req.body;

    const rawCourseId =
      courseId && typeof courseId === 'object'
        ? courseId._id || courseId.id
        : courseId;

    if (!rawCourseId || !mongoose.Types.ObjectId.isValid(rawCourseId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid course selection is required',
      });
    }

    if (!fileName || typeof fileName !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'A valid file name is required',
      });
    }

    if (
      !Number.isFinite(Number(fileSize)) ||
      Number(fileSize) <= 0 ||
      Number(fileSize) > MAX_UPLOAD_BYTES
    ) {
      return res.status(400).json({
        success: false,
        message: 'File must be between 1 byte and 10 MB',
      });
    }

    const safeFileName = sanitizeFileName(fileName);
    const extension = path.extname(safeFileName).toLowerCase();
    const resolvedMimeType = ALLOWED_MIME_TYPES[extension];

    if (!ALLOWED_EXTENSIONS.has(extension) || !resolvedMimeType) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported file type',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);

    const course = await Course.findOne({
      _id: rawCourseId,
      organizationId: orgId,
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found in your organization',
      });
    }

    if (
      req.user.role === 'instructor' &&
      !isInstructorAssignedToCourse(
        course,
        req.user.userId,
        req.user.email
      )
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not assigned to manage this course',
      });
    }

    const blobAuth = getBlobAuthOptions();

    if (!blobAuth) {
      if (isVercelDeployedRuntime()) {
        return res.status(503).json({
          success: false,
          message:
            'Vercel Blob storage is not configured. Set BLOB_READ_WRITE_TOKEN (or BLOB_STORE_ID with Vercel OIDC) in environment variables.',
        });
      }

      return res.status(200).json({
        success: true,
        data: {
          storage: 'local',
          uploadUrl: null,
          pathname: '',
          fileName: safeFileName,
          mimeType: resolvedMimeType,
          fileSize: Number(fileSize),
          courseId: String(course._id),
        },
      });
    }

    const pathname = [
      'study-materials',
      req.user.organizationId,
      String(course._id),
      `${crypto.randomUUID()}-${safeFileName}`,
    ].join('/');

    const validUntil = Date.now() + 5 * 60 * 1000;

    try {
      const signedToken = await issueSignedToken({
        pathname,
        operations: ['put'],
        validUntil,
        maximumSizeInBytes: MAX_UPLOAD_BYTES,
        allowedContentTypes: [resolvedMimeType],
        ...blobAuth,
      });

      const { presignedUrl } = await presignUrl(signedToken, {
        pathname,
        operation: 'put',
        access: 'private',
        validUntil,
      });

      return res.status(200).json({
        success: true,
        data: {
          storage: 'blob',
          uploadUrl: presignedUrl,
          pathname,
          fileName: safeFileName,
          mimeType: resolvedMimeType,
          fileSize: Number(fileSize),
          courseId: String(course._id),
        },
      });
    } catch (blobError) {
      if (!isVercelDeployedRuntime() && isBlobOidcDevelopmentError(blobError)) {
        return res.status(200).json({
          success: true,
          data: {
            storage: 'local',
            uploadUrl: null,
            pathname: '',
            fileName: safeFileName,
            mimeType: resolvedMimeType,
            fileSize: Number(fileSize),
            courseId: String(course._id),
          },
        });
      }
      throw blobError;
    }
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
      blobPathname = '',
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
      !isInstructorAssignedToCourse(course, req.user.userId, req.user.email)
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
    
    // Uploaded file from private Vercel Blob
    if (blobPathname) {
      safeOriginalFileName = sanitizeFileName(fileName || 'material.pdf');

      const ext = path.extname(safeOriginalFileName).toLowerCase();
      const expectedMimeType = ALLOWED_MIME_TYPES[ext];

      if (!expectedMimeType || !ALLOWED_EXTENSIONS.has(ext)) {
        return res.status(400).json({
          success: false,
          message: 'Unsupported file type',
        });
      }

      const expectedPrefix =
        `study-materials/${req.user.organizationId}/${course._id}/`;

      if (
        typeof blobPathname !== 'string' ||
        !blobPathname.startsWith(expectedPrefix) ||
        blobPathname.includes('..')
      ) {
        return res.status(400).json({
          success: false,
          message: 'Invalid uploaded file location',
        });
      }

      const blobAuth = getBlobAuthOptions();

      if (!blobAuth) {
        return res.status(503).json({
          success: false,
          message:
            'Vercel Blob credentials are missing. Configure BLOB_READ_WRITE_TOKEN (or BLOB_STORE_ID with Vercel OIDC).',
        });
      }

      const blobInfo = await head(blobPathname, {
        access: 'private',
        ...blobAuth,
      });

      if (blobInfo.pathname !== blobPathname) {
        return res.status(400).json({
          success: false,
          message: 'Uploaded file could not be verified',
        });
      }

      if (!blobInfo.size || blobInfo.size > MAX_UPLOAD_BYTES) {
        return res.status(400).json({
          success: false,
          message: 'Uploaded file is empty or exceeds 10 MB',
        });
      }

      if (blobInfo.contentType !== expectedMimeType) {
        return res.status(400).json({
          success: false,
          message: 'Uploaded file content type does not match its extension',
        });
      }

      storedFileName = blobPathname;
      resolvedMimeType = blobInfo.contentType;
      fileSize = blobInfo.size;
    }

    // Legacy Base64 upload: retain for local development and existing tests.
    else if (fileData && typeof fileData === 'string') {
      if (isVercelDeployedRuntime()) {
        return res.status(400).json({
          success: false,
          message: 'Please upload files using the secure upload URL',
        });
      }

      safeOriginalFileName = sanitizeFileName(fileName || 'material.pdf');
      const ext = path.extname(safeOriginalFileName).toLowerCase();

      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return res.status(400).json({
          success: false,
          message: 'Unsupported file type',
        });
      }

      const base64Body = fileData.includes(';base64,')
        ? fileData.split(';base64,')[1]
        : fileData;

      const buffer = Buffer.from(base64Body, 'base64');

      if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) {
        return res.status(400).json({
          success: false,
          message: 'Uploaded file is empty or exceeds 10 MB',
        });
      }

      const orgUploadDir = path.join(UPLOAD_ROOT, req.user.organizationId);
      await fs.mkdir(orgUploadDir, { recursive: true });

      storedFileName = `${Date.now()}-${crypto.randomUUID()}-${safeOriginalFileName}`;
      const targetPath = path.resolve(orgUploadDir, storedFileName);

      if (!targetPath.startsWith(UPLOAD_ROOT)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid file path',
        });
      }

      await fs.writeFile(targetPath, buffer);

      resolvedMimeType = String(
        mimeType || ALLOWED_MIME_TYPES[ext] || 'application/octet-stream'
      );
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
      return res.status(404).json({
        success: false,
        message: 'Material not found',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);

    const material = await StudyMaterial.findOne({
      _id: id,
      organizationId: orgId,
    });

    if (!material || !material.storedFileName) {
      return res.status(404).json({
        success: false,
        message: 'Material or attached file not found',
      });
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
          message: 'You must be enrolled in this course to download materials.',
        });
      }
    } else if (req.user.role === 'instructor') {
      const course = await Course.findOne({
        _id: material.courseId,
        organizationId: orgId,
      });

      if (
        !course ||
        !isInstructorAssignedToCourse(
          course,
          req.user.userId,
          req.user.email
        )
      ) {
        return res.status(403).json({
          success: false,
          message: 'You are not assigned to this course.',
        });
      }
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');

    const downloadName = sanitizeFileName(
      material.fileName || 'study-material'
    );

    // New private Vercel Blob file
    if (material.storedFileName.startsWith('study-materials/')) {
      const blobAuth = getBlobAuthOptions();

      if (!blobAuth) {
        return res.status(503).json({
          success: false,
          message:
            'Vercel Blob credentials are missing. Configure BLOB_READ_WRITE_TOKEN (or BLOB_STORE_ID with Vercel OIDC).',
        });
      }

      const blob = await get(material.storedFileName, {
        access: 'private',
        ...blobAuth,
      });

      if (!blob || !blob.stream) {
        return res.status(404).json({
          success: false,
          message: 'File not found in private storage',
        });
      }

      res.setHeader(
        'Content-Type',
        material.mimeType || 'application/octet-stream'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${downloadName}"`
      );

      if (blob.blob?.size) {
        res.setHeader('Content-Length', blob.blob.size);
      }

      const nodeStream =
        typeof blob.stream.pipe === 'function'
          ? blob.stream
          : Readable.fromWeb(blob.stream);

      nodeStream.on('error', (streamErr) => {
        if (!res.headersSent) {
          return next(streamErr);
        }
        res.destroy(streamErr);
      });

      return nodeStream.pipe(res);
    }

    // Legacy local file download
    const filePath = path.resolve(
      UPLOAD_ROOT,
      req.user.organizationId,
      path.basename(material.storedFileName)
    );

    if (!filePath.startsWith(UPLOAD_ROOT)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file location',
      });
    }

    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({
        success: false,
        message: 'File missing on server storage',
      });
    }

    if (material.mimeType) {
      res.setHeader('Content-Type', material.mimeType);
    }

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
      return res.status(404).json({
        success: false,
        message: 'Invalid material ID',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);

    const material = await StudyMaterial.findOne({
      _id: id,
      organizationId: orgId,
    });

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found',
      });
    }

    if (req.user.role === 'instructor') {
      const course = await Course.findOne({
        _id: material.courseId,
        organizationId: orgId,
      });

      if (
        !course ||
        !isInstructorAssignedToCourse(
          course,
          req.user.userId,
          req.user.email
        )
      ) {
        return res.status(403).json({
          success: false,
          message: 'You are not assigned to manage this course.',
        });
      }
    }

    if (material.storedFileName) {
      // Delete from private Vercel Blob
      if (material.storedFileName.startsWith('study-materials/')) {
        const blobAuth = getBlobAuthOptions();

        if (!blobAuth) {
          return res.status(503).json({
            success: false,
            message:
              'Vercel Blob credentials are missing. Configure BLOB_READ_WRITE_TOKEN (or BLOB_STORE_ID with Vercel OIDC).',
          });
        }

        await del(material.storedFileName, {
          access: 'private',
          ...blobAuth,
        });
      } else {
        // Delete legacy local file
        const filePath = path.resolve(
          UPLOAD_ROOT,
          req.user.organizationId,
          path.basename(material.storedFileName)
        );

        if (filePath.startsWith(UPLOAD_ROOT)) {
          await fs.unlink(filePath).catch(() => {});
        }
      }
    }

    await StudyMaterial.deleteOne({
      _id: id,
      organizationId: orgId,
    });

    return res.status(200).json({
      success: true,
      message: 'Study material removed',
    });
  } catch (error) {
    next(error);
  }
};
