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
      default: 'Faculty Instructor',
      trim: true,
    },
    createdById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    isPublished: {
      type: Boolean,
      default: true,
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

const questionResultSchema = new mongoose.Schema(
  {
    questionId: { type: String },
    topic: { type: String, required: true },
    selectedOptionIndex: { type: Number, default: -1 },
    correctOptionIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization reference is required'],
      index: true,
    },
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
      required: true,
      index: true,
    },
    learnerName: {
      type: String,
      default: 'Learner',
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
    questionResults: {
      type: [questionResultSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Quiz = mongoose.models.Quiz || mongoose.model('Quiz', quizSchema);
export const QuizAttempt =
  mongoose.models.QuizAttempt || mongoose.model('QuizAttempt', quizAttemptSchema);
export default Quiz;
