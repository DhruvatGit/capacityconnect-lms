import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Course from '../models/Course.js';
import StudyMaterial from '../models/StudyMaterial.js';
import User from '../models/User.js';
import { writeDbmsPdfsToDirectory } from '../utils/pdfGenerator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.resolve(repoRoot, '.env') });
dotenv.config({ path: path.resolve(serverRoot, '.env') });
dotenv.config();

/**
 * Generates the 3 DBMS PDF files into client/public/materials and server/uploads/<orgId>
 * and idempotently attaches them to the DBMS course in MongoDB.
 */
export async function attachDbmsPdfMaterials({
  course,
  orgId,
  authorName = 'Ekata Mukewar',
  authorId = null,
}) {
  if (!course || !orgId) {
    throw new Error('DBMS course and organizationId are required');
  }

  const publicMaterialsDir = path.join(repoRoot, 'client', 'public', 'materials');
  const orgUploadDir = path.join(serverRoot, 'uploads', String(orgId));

  const generated = await writeDbmsPdfsToDirectory(publicMaterialsDir, authorName);
  await fs.mkdir(orgUploadDir, { recursive: true });

  let createdCount = 0;
  let updatedCount = 0;

  for (const item of generated) {
    const { spec, fileSize, buffer } = item;
    const resourceUrl = `/materials/${spec.fileName}`;

    const existing = await StudyMaterial.findOne({
      organizationId: orgId,
      courseId: String(course._id),
      $or: [{ fileName: spec.fileName }, { title: spec.title }],
    });

    const storedFileName =
      existing?.storedFileName || `dbms-seed-${spec.fileName}`;
    const uploadPath = path.resolve(orgUploadDir, path.basename(storedFileName));
    await fs.writeFile(uploadPath, buffer);

    if (existing) {
      existing.title = spec.title;
      existing.courseTitle = course.title;
      existing.topic = spec.topic;
      existing.type = 'pdf';
      existing.content = spec.content;
      existing.resourceUrl = resourceUrl;
      existing.fileName = spec.fileName;
      existing.storedFileName = storedFileName;
      existing.mimeType = 'application/pdf';
      existing.fileSize = fileSize;
      existing.durationMinutes = spec.durationMinutes;
      await existing.save();
      updatedCount++;
    } else {
      await StudyMaterial.create({
        title: spec.title,
        courseId: String(course._id),
        courseTitle: course.title,
        topic: spec.topic,
        type: 'pdf',
        content: spec.content,
        resourceUrl,
        fileName: spec.fileName,
        storedFileName,
        mimeType: 'application/pdf',
        fileSize,
        durationMinutes: spec.durationMinutes,
        createdBy: authorName,
        createdById: authorId || undefined,
        organizationId: orgId,
      });
      createdCount++;
    }
  }

  return { createdCount, updatedCount, filesGenerated: generated.length };
}

async function runCli() {
  const connected = await connectDB();
  if (!connected) {
    console.error('[AttachDbmsPdfs] Unable to connect to MongoDB.');
    process.exit(1);
  }

  try {
    const dbmsCourses = await Course.find({
      title: { $regex: /^(dbms|database management systems)$/i },
    });

    const targets =
      dbmsCourses.length > 0
        ? dbmsCourses
        : await Course.find({ title: { $regex: /dbms|database/i } });

    if (targets.length === 0) {
      console.error('[AttachDbmsPdfs] No DBMS course found in MongoDB.');
      process.exitCode = 1;
      return;
    }

    for (const course of targets) {
      let authorId = course.instructorId || null;
      let authorName = course.instructor || 'Ekata Mukewar';

      if (!authorId && course.instructorEmail) {
        const inst = await User.findOne({
          organizationId: course.organizationId,
          email: course.instructorEmail.toLowerCase(),
        }).lean();
        if (inst) {
          authorId = inst._id;
          authorName = inst.name;
        }
      }

      const result = await attachDbmsPdfMaterials({
        course,
        orgId: course.organizationId,
        authorName,
        authorId,
      });

      console.log(
        `[AttachDbmsPdfs] Course "${course.title}" (${course._id}): created=${result.createdCount}, updated=${result.updatedCount}, PDFs=${result.filesGenerated}`
      );
    }
  } finally {
    await mongoose.disconnect();
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectRun) {
  runCli();
}
