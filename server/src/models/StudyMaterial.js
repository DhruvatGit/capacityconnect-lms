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
      enum: ['lecture_notes', 'video', 'slides', 'reference_link', 'reading'],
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
    durationMinutes: {
      type: Number,
      default: 15,
      min: 1,
    },
    createdBy: {
      type: String,
      default: 'Dr. Sarah Mitchell',
      trim: true,
    },
    organizationId: {
      type: String,
      default: 'org-demo-default',
      index: true,
    },
  },
  { timestamps: true }
);

export const StudyMaterial = mongoose.model('StudyMaterial', studyMaterialSchema);
export default StudyMaterial;
