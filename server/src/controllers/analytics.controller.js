import mongoose from 'mongoose';
import Course from '../models/Course.js';
import TopicProgress, { calculateTopicMetrics } from '../models/TopicProgress.js';

/**
 * Built-in baseline demo topic blueprints used for initial load and reset.
 */
export const initialDemoTopics = [
  {
    _id: 'demo-topic-1',
    topic: 'Client-Server Architecture & HTTP',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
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

/**
 * Mutable module-level in-memory store for offline/fallback mode.
 * Persists updates across GET /api/analytics/topics and GET /api/analytics/summary
 * during the running session when MongoDB is disconnected.
 */
let inMemoryFallbackTopics = JSON.parse(JSON.stringify(initialDemoTopics)).map((t) => ({
  ...t,
  lastStudiedAt: new Date(t.lastStudiedAt),
}));

export const getInMemoryTopics = () => inMemoryFallbackTopics;

export const resetInMemoryTopics = () => {
  inMemoryFallbackTopics = JSON.parse(JSON.stringify(initialDemoTopics)).map((t) => ({
    ...t,
    lastStudiedAt: new Date(t.lastStudiedAt),
  }));
  return inMemoryFallbackTopics;
};

// Backwards-compatible export alias
export const fallbackDemoTopics = inMemoryFallbackTopics;

/**
 * Generate human-readable insights from topic metrics
 */
const generateInsights = (topics) => {
  if (!topics || topics.length === 0) {
    return {
      recommendation: 'Enroll in courses and complete lessons to generate topic analytics.',
      topStrength: 'No assessment data recorded yet.',
      focusArea: null,
      topPerforming: null,
    };
  }

  // Sort topics by accuracy ascending to find the most pressing focus area
  const sortedByAccuracyAsc = [...topics].sort((a, b) => a.accuracyPercentage - b.accuracyPercentage);
  const weakest = sortedByAccuracyAsc.find(
    (t) => t.status === 'Needs Practice' || t.accuracyPercentage < 60
  ) || sortedByAccuracyAsc[0];

  // Sort topics by accuracy descending to find the top strength
  const sortedByAccuracyDesc = [...topics].sort((a, b) => b.accuracyPercentage - a.accuracyPercentage);
  const strongest = sortedByAccuracyDesc.find(
    (t) => t.accuracyPercentage >= 80 || t.status === 'Mastered'
  ) || sortedByAccuracyDesc[0];

  let recommendation = '';
  if (weakest) {
    recommendation = `Focus Area: Your assessment accuracy in "${weakest.topic}" is currently ${weakest.accuracyPercentage}%. We recommend reviewing the ${weakest.courseTitle} lessons and attempting practice quizzes to reinforce core concepts.`;
  } else {
    recommendation = 'Great progress! You are currently meeting or exceeding mastery thresholds across all tracked topics.';
  }

  let topStrength = '';
  if (strongest) {
    topStrength = `Strength Highlight: You have demonstrated high proficiency in "${strongest.topic}" with ${strongest.accuracyPercentage}% quiz accuracy (${strongest.questionsCorrect}/${strongest.questionsAttempted} correct).`;
  }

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
 * GET /api/analytics/topics
 * Returns topic-wise analytics records, optionally filtered by courseId, status, or search.
 */
export const getTopicAnalytics = async (req, res, next) => {
  try {
    const { courseId, status, search, userId = 'demo-learner-1' } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      // Disconnected / Offline Mode fallback using live mutable in-memory store
      let filtered = [...inMemoryFallbackTopics];
      if (courseId && courseId !== 'all') {
        filtered = filtered.filter((t) => String(t.courseId) === String(courseId));
      }
      if (status && status !== 'all') {
        filtered = filtered.filter((t) => t.status.toLowerCase() === status.toLowerCase());
      }
      if (search) {
        const query = search.toLowerCase();
        filtered = filtered.filter(
          (t) => t.topic.toLowerCase().includes(query) || (t.courseTitle && t.courseTitle.toLowerCase().includes(query))
        );
      }
      return res.status(200).json({
        success: true,
        count: filtered.length,
        isDemoData: true,
        data: filtered,
      });
    }

    const filter = {};
    if (userId) filter.userId = userId;
    if (courseId && courseId !== 'all') {
      if (!mongoose.Types.ObjectId.isValid(courseId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid courseId format',
        });
      }
      filter.courseId = courseId;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (search) {
      filter.$or = [
        { topic: { $regex: search, $options: 'i' } },
        { courseTitle: { $regex: search, $options: 'i' } },
      ];
    }

    let records = await TopicProgress.find(filter).sort({ masteryScore: -1 });

    // If no records in database yet, automatically seed from courses in database or fallback
    if (records.length === 0 && (!courseId || courseId === 'all') && !status && !search) {
      const courses = await Course.find();
      if (courses.length > 0) {
        await seedDemoTopicsForCourses(courses, userId);
        records = await TopicProgress.find(filter).sort({ masteryScore: -1 });
      }
    }

    if (records.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        data: [],
      });
    }

    res.status(200).json({
      success: true,
      count: records.length,
      isDemoData: false,
      data: records,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/summary
 * Returns high-level summary KPIs and automated plain-English insights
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
      const filter = {};
      if (userId) filter.userId = userId;
      if (courseId && courseId !== 'all') {
        if (!mongoose.Types.ObjectId.isValid(courseId)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid courseId format',
          });
        }
        filter.courseId = courseId;
      }
      topics = await TopicProgress.find(filter);
      if (topics.length === 0 && (!courseId || courseId === 'all')) {
        topics = [...inMemoryFallbackTopics];
      }
    }

    const totalTopics = topics.length;
    const completedTopics = topics.filter(
      (t) => t.completionPercentage === 100 || t.status === 'Mastered'
    ).length;

    const totalQuestionsAttempted = topics.reduce((acc, t) => acc + (t.questionsAttempted || 0), 0);
    const totalQuestionsCorrect = topics.reduce((acc, t) => acc + (t.questionsCorrect || 0), 0);
    const averageAccuracy = totalQuestionsAttempted > 0
      ? Math.round((totalQuestionsCorrect / totalQuestionsAttempted) * 100)
      : 0;

    const overallMasteryScore = totalTopics > 0
      ? Math.round(topics.reduce((acc, t) => acc + (t.masteryScore || 0), 0) / totalTopics)
      : 0;

    const focusAreasCount = topics.filter(
      (t) => t.status === 'Needs Practice' || t.accuracyPercentage < 60
    ).length;

    const totalStudyTimeMinutes = topics.reduce((acc, t) => acc + (t.timeSpentMinutes || 0), 0);

    const insights = generateInsights(topics);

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
        insights,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/analytics/progress
 * Records or updates lesson completion or practice attempts for a specific topic
 */
export const recordTopicProgress = async (req, res, next) => {
  try {
    const {
      courseId,
      courseTitle,
      topic,
      completedLessons,
      totalLessons,
      questionsAttempted,
      questionsCorrect,
      timeSpentMinutes = 0,
      userId = 'demo-learner-1',
      organizationId = 'org-demo-default',
    } = req.body;

    if (!topic || !topic.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Topic name is required',
      });
    }

    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: 'courseId is required',
      });
    }

    const isDbConnected = mongoose.connection.readyState === 1;

    // Disconnected in-memory update
    if (!isDbConnected) {
      const clean = topic.trim().toLowerCase();
      let target = inMemoryFallbackTopics.find(
        (t) => t.topic.toLowerCase() === clean && String(t.courseId) === String(courseId)
      ) || inMemoryFallbackTopics.find((t) => t.topic.toLowerCase() === clean);

      if (!target) {
        target = {
          _id: `demo-topic-${Date.now()}`,
          topic: topic.trim(),
          courseId: String(courseId),
          courseTitle: courseTitle || 'Course Topic',
          completedLessons: 0,
          totalLessons: 1,
          questionsAttempted: 0,
          questionsCorrect: 0,
          timeSpentMinutes: 0,
        };
        inMemoryFallbackTopics.push(target);
      }

      if (completedLessons !== undefined) target.completedLessons = Math.max(0, Number(completedLessons));
      if (totalLessons !== undefined) target.totalLessons = Math.max(1, Number(totalLessons));
      if (questionsAttempted !== undefined) target.questionsAttempted = Math.max(0, Number(questionsAttempted));
      if (questionsCorrect !== undefined) target.questionsCorrect = Math.max(0, Number(questionsCorrect));
      if (timeSpentMinutes !== undefined) target.timeSpentMinutes += Math.max(0, Number(timeSpentMinutes));
      if (courseTitle) target.courseTitle = courseTitle;

      const metrics = calculateTopicMetrics({
        completedLessons: target.completedLessons,
        totalLessons: target.totalLessons,
        questionsAttempted: target.questionsAttempted,
        questionsCorrect: target.questionsCorrect,
      });

      target.completionPercentage = metrics.completionPercentage;
      target.accuracyPercentage = metrics.accuracyPercentage;
      target.masteryScore = metrics.masteryScore;
      target.status = metrics.status;
      target.lastStudiedAt = new Date();

      return res.status(200).json({
        success: true,
        message: 'Progress recorded (in-memory mode)',
        data: target,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid courseId format',
      });
    }

    // Resolve course title if not passed
    let resolvedTitle = courseTitle;
    if (!resolvedTitle) {
      const course = await Course.findById(courseId);
      resolvedTitle = course ? course.title : 'Course Topic';
    }

    let progressRecord = await TopicProgress.findOne({
      userId,
      courseId,
      topic: topic.trim(),
    });

    if (!progressRecord) {
      progressRecord = new TopicProgress({
        userId,
        courseId,
        courseTitle: resolvedTitle,
        organizationId,
        topic: topic.trim(),
        totalLessons: Math.max(1, Number(totalLessons) || 1),
        completedLessons: Math.max(0, Number(completedLessons) || 0),
        questionsAttempted: Math.max(0, Number(questionsAttempted) || 0),
        questionsCorrect: Math.max(0, Number(questionsCorrect) || 0),
        timeSpentMinutes: Math.max(0, Number(timeSpentMinutes) || 0),
      });
    } else {
      if (completedLessons !== undefined) {
        progressRecord.completedLessons = Math.max(0, Number(completedLessons));
      }
      if (totalLessons !== undefined) {
        progressRecord.totalLessons = Math.max(1, Number(totalLessons));
      }
      if (questionsAttempted !== undefined) {
        progressRecord.questionsAttempted = Math.max(0, Number(questionsAttempted));
      }
      if (questionsCorrect !== undefined) {
        progressRecord.questionsCorrect = Math.max(0, Number(questionsCorrect));
      }
      if (timeSpentMinutes !== undefined) {
        progressRecord.timeSpentMinutes += Math.max(0, Number(timeSpentMinutes));
      }
      if (resolvedTitle) {
        progressRecord.courseTitle = resolvedTitle;
      }
    }

    await progressRecord.save();

    res.status(200).json({
      success: true,
      message: 'Topic progress successfully updated',
      data: progressRecord,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/analytics/practice
 * Records an incremental quiz/practice session (e.g. answering 5 questions with 4 correct)
 * Dynamic and persistent both in MongoDB connected mode and offline in-memory store.
 */
export const recordPracticeAttempt = async (req, res, next) => {
  try {
    const {
      topicId,
      courseId,
      topic,
      questionsAttempted,
      totalQuestions,
      questionsCorrect,
      correctAnswers,
      timeSpentMinutes,
      studyMinutes,
      minutesSpent,
      minutes,
      userId = 'demo-learner-1',
    } = req.body;

    const attemptedRaw = questionsAttempted !== undefined ? questionsAttempted : totalQuestions;
    const correctRaw = questionsCorrect !== undefined ? questionsCorrect : correctAnswers;
    const minutesRaw = timeSpentMinutes !== undefined ? timeSpentMinutes
      : (studyMinutes !== undefined ? studyMinutes
      : (minutesSpent !== undefined ? minutesSpent
      : (minutes !== undefined ? minutes : 15)));

    const attempted = Math.max(0, Number(attemptedRaw) || 0);
    const correct = Math.min(attempted, Math.max(0, Number(correctRaw) || 0));
    const studyMins = Math.max(0, Number(minutesRaw) || 0);

    if (attempted <= 0) {
      return res.status(400).json({
        success: false,
        message: 'questionsAttempted must be greater than 0',
      });
    }

    const isDbConnected = mongoose.connection.readyState === 1;

    // ----------------------------------------------------
    // Disconnected / Offline Mode (In-Memory Persistence)
    // ----------------------------------------------------
    if (!isDbConnected) {
      let target = null;
      if (topicId) {
        target = inMemoryFallbackTopics.find((t) => String(t._id) === String(topicId));
      }
      if (!target && topic) {
        const clean = topic.trim().toLowerCase();
        target = inMemoryFallbackTopics.find(
          (t) => t.topic.toLowerCase() === clean && (!courseId || String(t.courseId) === String(courseId))
        ) || inMemoryFallbackTopics.find((t) => t.topic.toLowerCase() === clean);
      }

      if (!target) {
        target = {
          _id: `demo-topic-${Date.now()}`,
          topic: topic ? topic.trim() : 'General Practice Topic',
          courseId: courseId ? String(courseId) : 'demo-course-1',
          courseTitle: 'Curriculum Course',
          completedLessons: 1,
          totalLessons: 1,
          questionsAttempted: 0,
          questionsCorrect: 0,
          timeSpentMinutes: 0,
        };
        inMemoryFallbackTopics.push(target);
      }

      // Increment counts
      target.questionsAttempted = (target.questionsAttempted || 0) + attempted;
      target.questionsCorrect = (target.questionsCorrect || 0) + correct;
      target.timeSpentMinutes = (target.timeSpentMinutes || 0) + studyMins;
      target.lastStudiedAt = new Date();

      // Recalculate metrics deterministically
      const metrics = calculateTopicMetrics({
        completedLessons: target.completedLessons || 0,
        totalLessons: target.totalLessons || 1,
        questionsAttempted: target.questionsAttempted,
        questionsCorrect: target.questionsCorrect,
      });

      target.completionPercentage = metrics.completionPercentage;
      target.accuracyPercentage = metrics.accuracyPercentage;
      target.masteryScore = metrics.masteryScore;
      target.status = metrics.status;

      return res.status(200).json({
        success: true,
        message: `Practice session logged (+${correct}/${attempted} correct, +${studyMins} mins). New accuracy: ${target.accuracyPercentage}%.`,
        data: target,
      });
    }

    // ----------------------------------------------------
    // MongoDB Connected Mode
    // ----------------------------------------------------
    let progressRecord = null;
    if (topicId && mongoose.Types.ObjectId.isValid(topicId)) {
      progressRecord = await TopicProgress.findById(topicId);
    } else if (courseId && topic) {
      progressRecord = await TopicProgress.findOne({
        userId,
        courseId,
        topic: topic.trim(),
      });
    }

    if (!progressRecord) {
      let resolvedCourseTitle = 'Curriculum Topic';
      if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
        const c = await Course.findById(courseId);
        if (c) resolvedCourseTitle = c.title;
      }
      progressRecord = new TopicProgress({
        userId,
        courseId: courseId && mongoose.Types.ObjectId.isValid(courseId) ? courseId : new mongoose.Types.ObjectId(),
        courseTitle: resolvedCourseTitle,
        topic: (topic || 'General Topic').trim(),
        totalLessons: 1,
        completedLessons: 0,
        questionsAttempted: 0,
        questionsCorrect: 0,
        timeSpentMinutes: 0,
      });
    }

    progressRecord.questionsAttempted += attempted;
    progressRecord.questionsCorrect += correct;
    progressRecord.timeSpentMinutes += studyMins;
    progressRecord.lastStudiedAt = new Date();

    await progressRecord.save();

    res.status(200).json({
      success: true,
      message: `Practice session logged (+${correct}/${attempted} correct, +${studyMins} mins). New accuracy: ${progressRecord.accuracyPercentage}%.`,
      data: progressRecord,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/analytics/seed
 * Resets or populates rich, realistic topic records in MongoDB Atlas
 */
export const seedDemoAnalytics = async (req, res, next) => {
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    if (!isDbConnected) {
      const resetData = resetInMemoryTopics();
      return res.status(200).json({
        success: true,
        message: 'Reset demo topics in local fallback state (database offline)',
        count: resetData.length,
        data: resetData,
      });
    }

    const courses = await Course.find();
    if (courses.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No courses found in database to map topic analytics. Please seed courses first.',
      });
    }

    const seededRecords = await seedDemoTopicsForCourses(courses, 'demo-learner-1');

    res.status(200).json({
      success: true,
      message: `Seeded ${seededRecords.length} topic analytics records successfully`,
      count: seededRecords.length,
      data: seededRecords,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/learner
 * Exact endpoint matching API.md section 8 specification
 */
export const getLearnerAnalytics = async (req, res, next) => {
  try {
    const { userId = 'demo-learner-1' } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    let coursesProgress = [];
    let topicAccuracy = [];

    if (!isDbConnected) {
      coursesProgress = [
        {
          courseId: 'demo-course-1',
          courseTitle: 'Full-Stack Web Architecture',
          progressPercentage: 65,
        },
        {
          courseId: 'demo-course-2',
          courseTitle: 'Distributed Systems & Cloud Infrastructure',
          progressPercentage: 30,
        },
        {
          courseId: 'demo-course-3',
          courseTitle: 'Data Structures & Algorithmic Analysis',
          progressPercentage: 85,
        },
      ];

      topicAccuracy = inMemoryFallbackTopics.map((t) => ({
        topic: t.topic,
        accuracy: t.accuracyPercentage,
        totalAttempted: t.questionsAttempted,
        correctCount: t.questionsCorrect,
        status: t.status,
      }));
    } else {
      const courses = await Course.find({ isPublished: true });
      coursesProgress = courses.map((c) => ({
        courseId: c._id,
        courseTitle: c.title,
        progressPercentage: c.progress || 0,
      }));

      const topics = await TopicProgress.find({ userId });
      topicAccuracy = topics.map((t) => ({
        topic: t.topic,
        accuracy: t.accuracyPercentage,
        totalAttempted: t.questionsAttempted,
        correctCount: t.questionsCorrect,
        status: t.status,
      }));
    }

    res.status(200).json({
      success: true,
      data: {
        coursesProgress,
        topicAccuracy,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Internal helper to seed realistic topic records mapped to existing courses
 */
const seedDemoTopicsForCourses = async (courses, userId) => {
  const seedBlueprint = [
    {
      courseMatch: 'Full-Stack Web Architecture',
      topics: [
        {
          topic: 'Client-Server Architecture & HTTP',
          completedLessons: 3,
          totalLessons: 3,
          questionsAttempted: 16,
          questionsCorrect: 15,
          timeSpentMinutes: 65,
        },
        {
          topic: 'RESTful API Design & Express Routing',
          completedLessons: 2,
          totalLessons: 3,
          questionsAttempted: 25,
          questionsCorrect: 22,
          timeSpentMinutes: 74,
        },
        {
          topic: 'NoSQL Schema Modeling & Indexes',
          completedLessons: 1,
          totalLessons: 2,
          questionsAttempted: 20,
          questionsCorrect: 15,
          timeSpentMinutes: 63,
        },
      ],
    },
    {
      courseMatch: 'Distributed Systems & Cloud Infrastructure',
      topics: [
        {
          topic: 'Distributed Consensus & CAP',
          completedLessons: 1,
          totalLessons: 2,
          questionsAttempted: 12,
          questionsCorrect: 5,
          timeSpentMinutes: 56,
        },
        {
          topic: 'Container Isolation & Docker DevOps',
          completedLessons: 0,
          totalLessons: 2,
          questionsAttempted: 10,
          questionsCorrect: 5,
          timeSpentMinutes: 46,
        },
      ],
    },
    {
      courseMatch: 'Data Structures & Algorithmic Analysis',
      topics: [
        {
          topic: 'Asymptotic Complexity & Trees',
          completedLessons: 4,
          totalLessons: 4,
          questionsAttempted: 13,
          questionsCorrect: 8,
          timeSpentMinutes: 95,
        },
        {
          topic: 'Graph Traversals & Topological Sort',
          completedLessons: 2,
          totalLessons: 3,
          questionsAttempted: 15,
          questionsCorrect: 13,
          timeSpentMinutes: 60,
        },
      ],
    },
    {
      courseMatch: 'Product Management for Technical Systems',
      topics: [
        {
          topic: 'Stakeholder Discovery & MVP Scoping',
          completedLessons: 1,
          totalLessons: 2,
          questionsAttempted: 10,
          questionsCorrect: 9,
          timeSpentMinutes: 40,
        },
      ],
    },
  ];

  const results = [];

  for (const blueprint of seedBlueprint) {
    const course = courses.find((c) => c.title.toLowerCase().includes(blueprint.courseMatch.toLowerCase())) || courses[0];
    if (!course) continue;

    for (const item of blueprint.topics) {
      const metrics = calculateTopicMetrics({
        completedLessons: item.completedLessons,
        totalLessons: item.totalLessons,
        questionsAttempted: item.questionsAttempted,
        questionsCorrect: item.questionsCorrect,
      });

      const upserted = await TopicProgress.findOneAndUpdate(
        {
          userId,
          courseId: course._id,
          topic: item.topic,
        },
        {
          userId,
          courseId: course._id,
          courseTitle: course.title,
          organizationId: course.organizationId || 'org-demo-default',
          topic: item.topic,
          completedLessons: item.completedLessons,
          totalLessons: item.totalLessons,
          questionsAttempted: item.questionsAttempted,
          questionsCorrect: item.questionsCorrect,
          completionPercentage: metrics.completionPercentage,
          accuracyPercentage: metrics.accuracyPercentage,
          masteryScore: metrics.masteryScore,
          status: metrics.status,
          timeSpentMinutes: item.timeSpentMinutes,
          lastStudiedAt: new Date(),
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      results.push(upserted);
    }
  }

  return results;
};
