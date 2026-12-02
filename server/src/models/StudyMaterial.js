import mongoose from 'mongoose';

const studyMaterialSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Material title is required'],
      trim: true,
    },
    courseId: {
      type: String,
      required: [true, 'Course reference is required'],
      index: true,
    },
    courseTitle: {
      type: String,
      default: 'General Course',
      trim: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic tag is required'],
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['lecture_notes', 'video', 'slides', 'reference_link', 'reading', 'document', 'pdf'],
      default: 'lecture_notes',
    },
    content: {
      type: String,
      default: '',
      trim: true,
    },
    resourceUrl: {
      type: String,
      default: '',
      trim: true,
    },
    fileName: {
      type: String,
      default: '',
      trim: true,
    },
    storedFileName: {
      type: String,
      default: '',
    },
    mimeType: {
      type: String,
      default: '',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    durationMinutes: {
      type: Number,
      default: 15,
      min: 1,
    },
    createdBy: {
      type: String,
      default: 'Faculty Instructor',
      trim: true,
    },
    createdById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization reference is required'],
      index: true,
    },
  },
  { timestamps: true }
);

export const StudyMaterial =
  mongoose.models.StudyMaterial || mongoose.model('StudyMaterial', studyMaterialSchema);
export default StudyMaterial;
