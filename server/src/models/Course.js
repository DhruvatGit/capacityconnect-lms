import mongoose from 'mongoose';

const lessonSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  duration: { type: String, default: '15 mins' },
  content: { type: String, default: '' },
  videoUrl: { type: String, default: '' },
  videoTitle: { type: String, default: '' },
  topic: { type: String, default: 'General', trim: true },
  resourceUrl: { type: String, default: '' },
  materialType: {
    type: String,
    enum: ['lecture_notes', 'video', 'slides', 'reference_link', 'reading'],
    default: 'lecture_notes',
  },
  quizId: { type: String, default: '' },
  isCompleted: { type: Boolean, default: false },
});

const moduleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  order: { type: Number, default: 0 },
  lessons: [lessonSchema],
});

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Course description is required'],
      trim: true,
    },
    category: {
      type: String,
      default: 'Engineering',
      trim: true,
    },
    instructor: {
      type: String,
      default: 'Prof. Alex Mercer',
      trim: true,
    },
    instructorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    organizationId: {
      type: String,
      default: 'org-demo-default',
      index: true,
    },
    thumbnailUrl: {
      type: String,
      default: '',
    },
    level: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
      default: 'Beginner',
    },
    duration: {
      type: String,
      default: '4 weeks',
    },
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    modules: [moduleSchema],
  },
  {
    timestamps: true,
  }
);

export const Course = mongoose.model('Course', courseSchema);
export default Course;

