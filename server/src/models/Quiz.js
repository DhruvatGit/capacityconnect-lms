import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema({
  prompt: {
    type: String,
    required: [true, 'Question prompt is required'],
    trim: true,
  },
  options: {
    type: [String],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length >= 2,
      message: 'At least 2 answer options are required',
    },
    required: true,
  },
  correctOptionIndex: {
    type: Number,
    required: true,
    min: 0,
  },
  explanation: {
    type: String,
    default: '',
    trim: true,
  },
  topic: {
    type: String,
    default: '',
    trim: true,
  },
});

const quizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Quiz title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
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
    passingScore: {
      type: Number,
      default: 60,
      min: 0,
      max: 100,
    },
    questions: {
      type: [questionSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: 'A quiz must contain at least 1 question',
      },
    },
    createdBy: {
      type: String,
      default: 'Dr. Sarah Mitchell',
      trim: true,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
    organizationId: {
      type: String,
      default: 'org-demo-default',
      index: true,
    },
  },
  { timestamps: true }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    quizId: {
      type: String,
      required: true,
      index: true,
    },
    quizTitle: {
      type: String,
      default: '',
    },
    courseId: {
      type: String,
      required: true,
      index: true,
    },
    courseTitle: {
      type: String,
      default: '',
    },
    topic: {
      type: String,
      required: true,
    },
    learnerId: {
      type: String,
      default: 'demo-learner-1',
      index: true,
    },
    learnerName: {
      type: String,
      default: 'Dhruv Prakash',
    },
    score: {
      type: Number,
      required: true,
    },
    totalQuestions: {
      type: Number,
      required: true,
    },
    percentage: {
      type: Number,
      required: true,
    },
    passed: {
      type: Boolean,
      required: true,
    },
  },
  { timestamps: true }
);

export const Quiz = mongoose.model('Quiz', quizSchema);
export const QuizAttempt = mongoose.model('QuizAttempt', quizAttemptSchema);
export default Quiz;
