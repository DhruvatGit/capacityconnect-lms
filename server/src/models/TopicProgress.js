import mongoose from 'mongoose';

/**
 * TopicProgress Model
 * Tracks topic-level mastery, lesson completion, and assessment accuracy
 * within the Capacity Connect LMS.
 */
const topicProgressSchema = new mongoose.Schema(
  {
    topic: {
      type: String,
      required: [true, 'Topic name is required'],
      trim: true,
      index: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course reference is required'],
      index: true,
    },
    courseTitle: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      default: 'General Course',
    },
    organizationId: {
      type: String,
      default: 'org-demo-default',
      trim: true,
      index: true,
    },
    userId: {
      type: String,
      default: 'demo-learner-1',
      trim: true,
      index: true,
    },
    completedLessons: {
      type: Number,
      default: 0,
      min: [0, 'Completed lessons cannot be negative'],
    },
    totalLessons: {
      type: Number,
      default: 1,
      min: [1, 'Total lessons must be at least 1'],
    },
    completionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    questionsAttempted: {
      type: Number,
      default: 0,
      min: [0, 'Questions attempted cannot be negative'],
    },
    questionsCorrect: {
      type: Number,
      default: 0,
      min: [0, 'Questions correct cannot be negative'],
    },
    accuracyPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    masteryScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    timeSpentMinutes: {
      type: Number,
      default: 0,
      min: [0, 'Time spent cannot be negative'],
    },
    lastStudiedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['Needs Practice', 'On Track', 'Strong', 'Mastered'],
      default: 'Needs Practice',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for unique topic progress per user, course, and topic
topicProgressSchema.index({ userId: 1, courseId: 1, topic: 1 }, { unique: true });

/**
 * Helper to compute percentages, mastery, and status deterministically
 */
export const calculateTopicMetrics = ({
  completedLessons = 0,
  totalLessons = 1,
  questionsAttempted = 0,
  questionsCorrect = 0,
}) => {
  const safeTotalLessons = Math.max(1, totalLessons);
  const safeCompletedLessons = Math.min(safeTotalLessons, Math.max(0, completedLessons));
  const completionPercentage = Math.round((safeCompletedLessons / safeTotalLessons) * 100);

  let accuracyPercentage = 0;
  if (questionsAttempted > 0) {
    const safeCorrect = Math.min(questionsAttempted, Math.max(0, questionsCorrect));
    accuracyPercentage = Math.round((safeCorrect / questionsAttempted) * 100);
  }

  // Mastery score calculation:
  // When quiz questions exist, weighted 40% completion + 60% assessment accuracy.
  // When no quiz questions exist yet, fallback to 100% completion percentage.
  const masteryScore = questionsAttempted > 0
    ? Math.round(0.4 * completionPercentage + 0.6 * accuracyPercentage)
    : completionPercentage;

  // Status badge rule:
  // Mastered: >= 85% accuracy (or >= 90% completion if no quiz yet)
  // Strong: >= 70% accuracy (or >= 70% completion)
  // On Track: >= 50% accuracy (or >= 40% completion)
  // Needs Practice: < 50% accuracy (or < 40% completion)
  let status = 'Needs Practice';
  if (questionsAttempted > 0) {
    if (accuracyPercentage >= 85) status = 'Mastered';
    else if (accuracyPercentage >= 70) status = 'Strong';
    else if (accuracyPercentage >= 50) status = 'On Track';
    else status = 'Needs Practice';
  } else {
    if (completionPercentage >= 90) status = 'Mastered';
    else if (completionPercentage >= 70) status = 'Strong';
    else if (completionPercentage >= 40) status = 'On Track';
    else status = 'Needs Practice';
  }

  return {
    completionPercentage,
    accuracyPercentage,
    masteryScore,
    status,
  };
};

// Pre-save lifecycle hook to ensure computed fields stay in sync
topicProgressSchema.pre('save', function (next) {
  const metrics = calculateTopicMetrics({
    completedLessons: this.completedLessons,
    totalLessons: this.totalLessons,
    questionsAttempted: this.questionsAttempted,
    questionsCorrect: this.questionsCorrect,
  });

  this.completionPercentage = metrics.completionPercentage;
  this.accuracyPercentage = metrics.accuracyPercentage;
  this.masteryScore = metrics.masteryScore;
  this.status = metrics.status;
  this.lastStudiedAt = new Date();

  next();
});

export const TopicProgress = mongoose.model('TopicProgress', topicProgressSchema);
export default TopicProgress;
