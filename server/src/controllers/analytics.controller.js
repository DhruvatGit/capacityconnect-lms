import mongoose from 'mongoose';
import Course from '../models/Course.js';
import TopicProgress, { calculateTopicMetrics } from '../models/TopicProgress.js';

export const initialDemoTopics = [
  {
    _id: 'demo-topic-1',
    topic: 'Client-Server Architecture & HTTP',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
    userId: 'demo-learner-1',
    learnerName: 'Dhruv Prakash',
    completedLessons: 3,
    totalLessons: 3,
    completionPercentage: 100,
    questionsAttempted: 16,
    questionsCorrect: 15,
    accuracyPercentage: 94,
    masteryScore: 96,
    timeSpentMinutes: 65,
    status: 'Mastered',
    lastStudiedAt: new Date(Date.now() - 3600000 * 4),
  },
  {
    _id: 'demo-topic-2',
    topic: 'RESTful API Design & Express Routing',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
    userId: 'demo-learner-1',
    learnerName: 'Dhruv Prakash',
    completedLessons: 2,
    totalLessons: 3,
    completionPercentage: 67,
    questionsAttempted: 25,
    questionsCorrect: 22,
    accuracyPercentage: 88,
    masteryScore: 80,
    timeSpentMinutes: 74,
    status: 'Mastered',
    lastStudiedAt: new Date(Date.now() - 3600000 * 8),
  },
  {
    _id: 'demo-topic-3',
    topic: 'NoSQL Schema Modeling & Indexes',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
    userId: 'demo-learner-1',
    learnerName: 'Dhruv Prakash',
    completedLessons: 1,
    totalLessons: 2,
    completionPercentage: 50,
    questionsAttempted: 20,
    questionsCorrect: 15,
    accuracyPercentage: 75,
    masteryScore: 65,
    timeSpentMinutes: 63,
    status: 'Strong',
    lastStudiedAt: new Date(Date.now() - 3600000 * 24),
  },
  {
    _id: 'demo-topic-4',
    topic: 'Asymptotic Complexity & Trees',
    courseId: 'demo-course-3',
    courseTitle: 'Data Structures & Algorithmic Analysis',
    userId: 'demo-learner-1',
    learnerName: 'Dhruv Prakash',
    completedLessons: 4,
    totalLessons: 4,
    completionPercentage: 100,
    questionsAttempted: 13,
    questionsCorrect: 8,
    accuracyPercentage: 62,
    masteryScore: 77,
    timeSpentMinutes: 95,
    status: 'On Track',
    lastStudiedAt: new Date(Date.now() - 3600000 * 48),
  },
  {
    _id: 'demo-topic-5',
    topic: 'Distributed Consensus & CAP',
    courseId: 'demo-course-2',
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    userId: 'demo-learner-1',
    learnerName: 'Dhruv Prakash',
    completedLessons: 1,
    totalLessons: 2,
    completionPercentage: 50,
    questionsAttempted: 12,
    questionsCorrect: 5,
    accuracyPercentage: 42,
    masteryScore: 45,
    timeSpentMinutes: 56,
    status: 'Needs Practice',
    lastStudiedAt: new Date(Date.now() - 3600000 * 72),
  },
  {
    _id: 'demo-topic-6',
    topic: 'Container Isolation & Docker DevOps',
    courseId: 'demo-course-2',
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    userId: 'demo-learner-1',
    learnerName: 'Dhruv Prakash',
    completedLessons: 0,
    totalLessons: 2,
    completionPercentage: 0,
    questionsAttempted: 10,
    questionsCorrect: 5,
    accuracyPercentage: 50,
    masteryScore: 30,
    timeSpentMinutes: 46,
    status: 'Needs Practice',
    lastStudiedAt: new Date(Date.now() - 3600000 * 96),
  },
];

// Additional cohort learners for Instructor Student Analytics view
const demoCohortLearners = [
  {
    learnerId: 'demo-learner-2',
    learnerName: 'Ananya Sharma',
    enrolledCourses: 3,
    avgCompletion: 84,
    avgAccuracy: 89,
    weakestTopic: 'Container Isolation & Docker DevOps',
    weakestAccuracy: 68,
    quizzesTaken: 6,
    status: 'Excelling',
  },
  {
    learnerId: 'demo-learner-3',
    learnerName: 'Rohan Verma',
    enrolledCourses: 2,
    avgCompletion: 45,
    avgAccuracy: 51,
    weakestTopic: 'Distributed Consensus & CAP',
    weakestAccuracy: 38,
    quizzesTaken: 4,
    status: 'Needs Support',
  },
  {
    learnerId: 'demo-learner-4',
    learnerName: 'Meera Iyer',
    enrolledCourses: 3,
    avgCompletion: 72,
    avgAccuracy: 76,
    weakestTopic: 'NoSQL Schema Modeling & Indexes',
    weakestAccuracy: 60,
    quizzesTaken: 5,
    status: 'On Track',
  },
];

let inMemoryFallbackTopics = JSON.parse(JSON.stringify(initialDemoTopics)).map((t) => ({
  ...t,
  lastStudiedAt: new Date(t.lastStudiedAt),
}));

const generateInsights = (topics) => {
  if (!topics || topics.length === 0) {
    return {
      recommendation: 'Enroll in courses and complete lessons or quizzes to generate topic analytics.',
      topStrength: 'No assessment data recorded yet.',
      focusArea: null,
      topPerforming: null,
    };
  }

  const sortedAsc = [...topics].sort((a, b) => a.accuracyPercentage - b.accuracyPercentage);
  const weakest = sortedAsc.find((t) => t.status === 'Needs Practice' || t.accuracyPercentage < 60) || sortedAsc[0];

  const sortedDesc = [...topics].sort((a, b) => b.accuracyPercentage - a.accuracyPercentage);
  const strongest = sortedDesc.find((t) => t.accuracyPercentage >= 80 || t.status === 'Mastered') || sortedDesc[0];

  const recommendation = weakest
    ? `Focus Area: Your accuracy in "${weakest.topic}" is ${weakest.accuracyPercentage}%. Review the ${weakest.courseTitle} study materials and take a practice quiz.`
    : 'Great progress! You are meeting or exceeding mastery thresholds across all tracked topics.';

  const topStrength = strongest
    ? `Strength Highlight: High proficiency in "${strongest.topic}" with ${strongest.accuracyPercentage}% accuracy (${strongest.questionsCorrect}/${strongest.questionsAttempted} correct).`
    : '';

  return {
    recommendation,
    topStrength,
    focusArea: weakest
      ? {
          topic: weakest.topic,
          courseTitle: weakest.courseTitle,
          accuracyPercentage: weakest.accuracyPercentage,
          status: weakest.status,
        }
      : null,
    topPerforming: strongest
      ? {
          topic: strongest.topic,
          courseTitle: strongest.courseTitle,
          accuracyPercentage: strongest.accuracyPercentage,
          status: strongest.status,
        }
      : null,
  };
};

/**
 * Shared helper invoked when a learner submits a quiz so quiz scores
 * automatically feed into Topic-Wise Analytics.
 */
export const recordQuizToAnalytics = async ({
  courseId,
  courseTitle,
  topic,
  questionsAttempted,
  questionsCorrect,
  timeSpentMinutes = 10,
  userId = 'demo-learner-1',
  learnerName = 'Dhruv Prakash',
}) => {
  const attempted = Math.max(0, Number(questionsAttempted) || 0);
  const correct = Math.min(attempted, Math.max(0, Number(questionsCorrect) || 0));
  if (attempted === 0 || !topic) return null;

  const isDbConnected = mongoose.connection.readyState === 1;

  if (!isDbConnected) {
    const clean = topic.trim().toLowerCase();
    let target = inMemoryFallbackTopics.find(
      (t) => t.topic.toLowerCase() === clean && (!courseId || String(t.courseId) === String(courseId))
    ) || inMemoryFallbackTopics.find((t) => t.topic.toLowerCase() === clean);

    if (!target) {
      target = {
        _id: `demo-topic-${Date.now()}`,
        topic: topic.trim(),
        courseId: String(courseId || 'demo-course-1'),
        courseTitle: courseTitle || 'Course Curriculum',
        userId,
        learnerName,
        completedLessons: 1,
        totalLessons: 1,
        questionsAttempted: 0,
        questionsCorrect: 0,
        timeSpentMinutes: 0,
      };
      inMemoryFallbackTopics.push(target);
    }

    target.questionsAttempted += attempted;
    target.questionsCorrect += correct;
    target.timeSpentMinutes += Math.max(1, Number(timeSpentMinutes) || 10);
    target.lastStudiedAt = new Date();

    const metrics = calculateTopicMetrics({
      completedLessons: target.completedLessons,
      totalLessons: target.totalLessons,
      questionsAttempted: target.questionsAttempted,
      questionsCorrect: target.questionsCorrect,
    });
    Object.assign(target, metrics);
    return target;
  }

  let record = await TopicProgress.findOne({
    userId,
    courseId: String(courseId),
    topic: topic.trim(),
  });

  if (!record) {
    record = new TopicProgress({
      userId,
      learnerName,
      courseId: String(courseId),
      courseTitle: courseTitle || 'Course Curriculum',
      topic: topic.trim(),
      totalLessons: 1,
      completedLessons: 1,
      questionsAttempted: 0,
      questionsCorrect: 0,
      timeSpentMinutes: 0,
    });
  }

  record.questionsAttempted += attempted;
  record.questionsCorrect += correct;
  record.timeSpentMinutes += Math.max(1, Number(timeSpentMinutes) || 10);
  await record.save();
  return record;
};

/**
 * GET /api/analytics/topics
 */
export const getTopicAnalytics = async (req, res, next) => {
  try {
    const { courseId, status, search, userId = 'demo-learner-1' } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      let filtered = [...inMemoryFallbackTopics];
      if (courseId && courseId !== 'all') {
        filtered = filtered.filter((t) => String(t.courseId) === String(courseId));
      }
      if (status && status !== 'all') {
        filtered = filtered.filter((t) => t.status.toLowerCase() === status.toLowerCase());
      }
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(
          (t) => t.topic.toLowerCase().includes(q) || (t.courseTitle && t.courseTitle.toLowerCase().includes(q))
        );
      }
      return res.status(200).json({ success: true, count: filtered.length, isDemoData: true, data: filtered });
    }

    const filter = {};
    if (userId) filter.userId = userId;
    if (courseId && courseId !== 'all') filter.courseId = String(courseId);
    if (status && status !== 'all') filter.status = status;
    if (search) {
      filter.$or = [
        { topic: { $regex: search, $options: 'i' } },
        { courseTitle: { $regex: search, $options: 'i' } },
      ];
    }

    let records = await TopicProgress.find(filter).sort({ masteryScore: -1 });
    if (records.length === 0 && (!courseId || courseId === 'all') && !status && !search) {
      // Fall back gracefully if DB has no topic records yet
      return res.status(200).json({
        success: true,
        count: inMemoryFallbackTopics.length,
        isDemoData: true,
        data: inMemoryFallbackTopics,
      });
    }

    res.status(200).json({ success: true, count: records.length, isDemoData: false, data: records });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/summary
 */
export const getAnalyticsSummary = async (req, res, next) => {
  try {
    const { courseId, userId = 'demo-learner-1' } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    let topics = [];
    if (!isDbConnected) {
      topics = [...inMemoryFallbackTopics];
      if (courseId && courseId !== 'all') {
        topics = topics.filter((t) => String(t.courseId) === String(courseId));
      }
    } else {
      const filter = { userId };
      if (courseId && courseId !== 'all') filter.courseId = String(courseId);
      topics = await TopicProgress.find(filter);
      if (topics.length === 0 && (!courseId || courseId === 'all')) {
        topics = [...inMemoryFallbackTopics];
      }
    }

    const totalTopics = topics.length;
    const completedTopics = topics.filter((t) => t.completionPercentage === 100 || t.status === 'Mastered').length;
    const totalQuestionsAttempted = topics.reduce((acc, t) => acc + (t.questionsAttempted || 0), 0);
    const totalQuestionsCorrect = topics.reduce((acc, t) => acc + (t.questionsCorrect || 0), 0);
    const averageAccuracy = totalQuestionsAttempted > 0
      ? Math.round((totalQuestionsCorrect / totalQuestionsAttempted) * 100)
      : 0;
    const overallMasteryScore = totalTopics > 0
      ? Math.round(topics.reduce((acc, t) => acc + (t.masteryScore || 0), 0) / totalTopics)
      : 0;
    const focusAreasCount = topics.filter((t) => t.status === 'Needs Practice' || t.accuracyPercentage < 60).length;
    const totalStudyTimeMinutes = topics.reduce((acc, t) => acc + (t.timeSpentMinutes || 0), 0);

    res.status(200).json({
      success: true,
      data: {
        totalTopics,
        completedTopics,
        overallMasteryScore,
        averageAccuracy,
        focusAreasCount,
        totalQuestionsAttempted,
        totalQuestionsCorrect,
        totalStudyTimeMinutes,
        insights: generateInsights(topics),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/analytics/practice
 */
export const recordPracticeAttempt = async (req, res, next) => {
  try {
    const {
      topicId,
      courseId,
      courseTitle,
      topic,
      questionsAttempted = 0,
      questionsCorrect = 0,
      timeSpentMinutes = 15,
      userId = 'demo-learner-1',
    } = req.body;

    const attempted = Math.max(0, Number(questionsAttempted) || 0);
    const correct = Math.min(attempted, Math.max(0, Number(questionsCorrect) || 0));
    const studyMins = Math.max(1, Number(timeSpentMinutes) || 15);

    if (attempted <= 0) {
      return res.status(400).json({ success: false, message: 'questionsAttempted must be greater than 0' });
    }

    const updated = await recordQuizToAnalytics({
      courseId,
      courseTitle,
      topic: topic || (inMemoryFallbackTopics.find((t) => String(t._id) === String(topicId))?.topic) || 'General Topic',
      questionsAttempted: attempted,
      questionsCorrect: correct,
      timeSpentMinutes: studyMins,
      userId,
    });

    res.status(200).json({
      success: true,
      message: `Practice session logged (+${correct}/${attempted} correct). New accuracy: ${updated?.accuracyPercentage ?? 0}%.`,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/instructor
 * Cohort & student-level analytics for the Instructor Portal
 */
export const getInstructorAnalytics = async (req, res, next) => {
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let topics = [];

    if (!isDbConnected) {
      topics = [...inMemoryFallbackTopics];
    } else {
      topics = await TopicProgress.find({});
      if (topics.length === 0) topics = [...inMemoryFallbackTopics];
    }

    // Build primary demo learner summary dynamically from current topic state
    const primaryAttempted = topics.reduce((a, t) => a + (t.questionsAttempted || 0), 0);
    const primaryCorrect = topics.reduce((a, t) => a + (t.questionsCorrect || 0), 0);
    const primaryAvgAcc = primaryAttempted > 0 ? Math.round((primaryCorrect / primaryAttempted) * 100) : 0;
    const primaryAvgComp = topics.length > 0
      ? Math.round(topics.reduce((a, t) => a + (t.completionPercentage || 0), 0) / topics.length)
      : 0;
    const sortedWeak = [...topics].sort((a, b) => a.accuracyPercentage - b.accuracyPercentage);
    const weakest = sortedWeak[0];

    const primaryLearner = {
      learnerId: 'demo-learner-1',
      learnerName: 'Dhruv Prakash',
      enrolledCourses: 3,
      avgCompletion: primaryAvgComp,
      avgAccuracy: primaryAvgAcc,
      weakestTopic: weakest ? weakest.topic : 'N/A',
      weakestAccuracy: weakest ? weakest.accuracyPercentage : 0,
      quizzesTaken: Math.max(4, Math.round(primaryAttempted / 15)),
      status: primaryAvgAcc >= 80 ? 'Excelling' : primaryAvgAcc >= 60 ? 'On Track' : 'Needs Support',
    };

    const learners = [primaryLearner, ...demoCohortLearners];
    const topicsNeedingAttention = topics
      .filter((t) => t.accuracyPercentage < 70 || t.status === 'Needs Practice')
      .sort((a, b) => a.accuracyPercentage - b.accuracyPercentage);

    const cohortAvgAccuracy = Math.round(
      learners.reduce((acc, l) => acc + l.avgAccuracy, 0) / learners.length
    );
    const cohortAvgCompletion = Math.round(
      learners.reduce((acc, l) => acc + l.avgCompletion, 0) / learners.length
    );

    res.status(200).json({
      success: true,
      data: {
        cohortSummary: {
          totalLearners: learners.length,
          learnersNeedingSupport: learners.filter((l) => l.status === 'Needs Support').length,
          cohortAvgAccuracy,
          cohortAvgCompletion,
          topicsNeedingAttentionCount: topicsNeedingAttention.length,
        },
        learners,
        topicsBreakdown: topics,
        topicsNeedingAttention,
      },
    });
  } catch (error) {
    next(error);
  }
};
