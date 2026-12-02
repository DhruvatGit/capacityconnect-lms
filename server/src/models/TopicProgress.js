import mongoose from 'mongoose';

const topicProgressSchema = new mongoose.Schema(
  {
    topic: {
      type: String,
      required: [true, 'Topic name is required'],
      trim: true,
      index: true,
    },
    courseId: {
      type: String,
      required: [true, 'Course reference is required'],
      index: true,
    },
    courseTitle: {
      type: String,
      required: true,
      trim: true,
      default: 'General Course',
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization reference is required'],
      index: true,
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    learnerName: {
      type: String,
      default: 'Learner',
    },
    completedLessons: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalLessons: {
      type: Number,
      default: 1,
      min: 1,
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
      min: 0,
    },
    questionsCorrect: {
      type: Number,
      default: 0,
      min: 0,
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
      min: 0,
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
  },
  { timestamps: true }
);

topicProgressSchema.index({ organizationId: 1, userId: 1, courseId: 1, topic: 1 }, { unique: true });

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

  const masteryScore =
    questionsAttempted > 0
      ? Math.round(0.4 * completionPercentage + 0.6 * accuracyPercentage)
      : completionPercentage;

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

export const TopicProgress =
  mongoose.models.TopicProgress || mongoose.model('TopicProgress', topicProgressSchema);
export default TopicProgress;
