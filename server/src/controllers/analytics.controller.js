import mongoose from 'mongoose';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import User from '../models/User.js';
import Quiz, { QuizAttempt } from '../models/Quiz.js';
import { computeCourseLessonStats } from './enrollment.controller.js';
import { buildInstructorOwnershipFilter } from './course.controller.js';

async function getExistingQuizIdSet(orgId, courseIds = null) {
  const quizFilter = { organizationId: orgId };
  if (Array.isArray(courseIds)) {
    quizFilter.courseId = { $in: courseIds };
  }
  const quizzes = await Quiz.find(quizFilter).select('_id').lean();
  return new Set(quizzes.map((q) => String(q._id)));
}

/**
 * Latest Attempt Rule:
 * For repeated attempts on the same quiz by the same learner,
 * retain ONLY the most recent attempt (by createdAt).
 */
export function selectLatestAttempts(attempts = []) {
  const latestMap = new Map();
  for (const att of attempts) {
    const key = `${String(att.learnerId)}::${String(att.quizId)}`;
    const existing = latestMap.get(key);
    if (!existing || new Date(att.createdAt) > new Date(existing.createdAt)) {
      latestMap.set(key, att);
    }
  }
  return Array.from(latestMap.values());
}

/**
 * Aggregates Topic-wise Assessment Accuracy % strictly from latest attempts.
 */
export function aggregateTopicAccuracy(latestAttempts = []) {
  const topicMap = new Map();

  for (const att of latestAttempts) {
    const courseId = String(att.courseId || '');
    const courseTitle = att.courseTitle || 'Course';

    if (Array.isArray(att.questionResults) && att.questionResults.length > 0) {
      for (const qr of att.questionResults) {
        const topicName = (qr.topic || att.topic || 'General').trim();
        const key = `${courseId}::${topicName.toLowerCase()}`;
        if (!topicMap.has(key)) {
          topicMap.set(key, {
            topic: topicName,
            courseId,
            courseTitle,
            questionsAttempted: 0,
            questionsCorrect: 0,
            lastStudiedAt: att.createdAt,
          });
        }
        const entry = topicMap.get(key);
        entry.questionsAttempted += 1;
        if (qr.isCorrect) entry.questionsCorrect += 1;
        if (new Date(att.createdAt) > new Date(entry.lastStudiedAt)) {
          entry.lastStudiedAt = att.createdAt;
        }
      }
    } else {
      const topicName = (att.topic || 'General').trim();
      const key = `${courseId}::${topicName.toLowerCase()}`;
      if (!topicMap.has(key)) {
        topicMap.set(key, {
          topic: topicName,
          courseId,
          courseTitle,
          questionsAttempted: 0,
          questionsCorrect: 0,
          lastStudiedAt: att.createdAt,
        });
      }
      const entry = topicMap.get(key);
      entry.questionsAttempted += Number(att.totalQuestions) || 0;
      entry.questionsCorrect += Number(att.score) || 0;
      if (new Date(att.createdAt) > new Date(entry.lastStudiedAt)) {
        entry.lastStudiedAt = att.createdAt;
      }
    }
  }

  return Array.from(topicMap.values()).map((entry) => {
    const accuracyPercentage =
      entry.questionsAttempted > 0
        ? Math.round((entry.questionsCorrect / entry.questionsAttempted) * 100)
        : 0;

    let status = 'Needs Practice';
    if (accuracyPercentage >= 85) status = 'Mastered';
    else if (accuracyPercentage >= 70) status = 'Strong';
    else if (accuracyPercentage >= 50) status = 'On Track';

    return {
      ...entry,
      accuracyPercentage,
      status,
    };
  });
}

const generateInsights = (topics) => {
  if (!topics || topics.length === 0) {
    return {
      recommendation:
        'Complete lessons and attempt quizzes in your enrolled courses to generate topic-wise accuracy insights.',
      topStrength: 'No graded quiz attempts recorded yet.',
      focusArea: null,
      topPerforming: null,
    };
  }

  const sortedAsc = [...topics].sort((a, b) => a.accuracyPercentage - b.accuracyPercentage);
  const weakest = sortedAsc[0];

  const sortedDesc = [...topics].sort((a, b) => b.accuracyPercentage - a.accuracyPercentage);
  const strongest = sortedDesc[0];

  return {
    recommendation: weakest
      ? `Focus Area: Your latest accuracy in "${weakest.topic}" is ${weakest.accuracyPercentage}% (${weakest.questionsCorrect}/${weakest.questionsAttempted}). Review "${weakest.courseTitle}" materials.`
      : 'Great progress across your topics.',
    topStrength: strongest
      ? `Top Strength: "${strongest.topic}" at ${strongest.accuracyPercentage}% accuracy (${strongest.questionsCorrect}/${strongest.questionsAttempted}).`
      : '',
    focusArea: weakest || null,
    topPerforming: strongest || null,
  };
};

/**
 * GET /api/analytics/topics
 * Real DB-backed Topic-Wise Assessment Accuracy % (Latest Attempt Rule)
 * + Lesson Completion % per course.
 */
export const getTopicAnalytics = async (req, res, next) => {
  try {
    const { courseId, status, search } = req.query;
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const targetLearnerId =
      req.user.role === 'learner'
        ? req.user.userId
        : req.query.userId || req.user.userId;

    const attemptFilter = {
      organizationId: orgId,
      learnerId: String(targetLearnerId),
    };
    if (courseId && courseId !== 'all') {
      attemptFilter.courseId = String(courseId);
    }

    const existingQuizIds = await getExistingQuizIdSet(orgId);
    attemptFilter.quizId = { $in: Array.from(existingQuizIds) };

    const allAttempts = await QuizAttempt.find(attemptFilter).sort({ createdAt: -1 }).lean();
    const latestAttempts = selectLatestAttempts(allAttempts);
    let topics = aggregateTopicAccuracy(latestAttempts);

    // Enrich each topic row with the learner's real lesson completion % for that course
    const enrollments = mongoose.Types.ObjectId.isValid(targetLearnerId)
      ? await Enrollment.find({
          organizationId: orgId,
          learnerId: new mongoose.Types.ObjectId(targetLearnerId),
        })
          .populate('courseId', 'title modules')
          .lean()
      : [];

    const courseProgressMap = new Map();
    for (const enr of enrollments) {
      if (enr.courseId) {
        const stats = computeCourseLessonStats(enr.courseId, enr.completedLessons);
        courseProgressMap.set(String(enr.courseId._id), stats);
      }
    }

    topics = topics.map((t) => {
      const courseStats = courseProgressMap.get(String(t.courseId));
      return {
        ...t,
        _id: `${t.courseId}-${t.topic}`,
        completedLessons: courseStats ? courseStats.completedCount : 0,
        totalLessons: courseStats ? courseStats.totalLessons : 0,
        completionPercentage: courseStats ? courseStats.progressPercentage : 0,
      };
    });

    if (status && status !== 'all') {
      topics = topics.filter((t) => t.status.toLowerCase() === status.toLowerCase());
    }
    if (search) {
      const q = search.toLowerCase();
      topics = topics.filter(
        (t) =>
          t.topic.toLowerCase().includes(q) ||
          (t.courseTitle && t.courseTitle.toLowerCase().includes(q))
      );
    }

    topics.sort((a, b) => b.accuracyPercentage - a.accuracyPercentage);

    return res.status(200).json({
      success: true,
      count: topics.length,
      data: topics,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/summary
 * Real DB-backed learner summary:
 * 1. Lesson Completion Percentage (from Enrollment + Course)
 * 2. Topic-Wise Assessment Accuracy Percentage (Latest Attempt Rule)
 */
export const getAnalyticsSummary = async (req, res, next) => {
  try {
    const { courseId } = req.query;
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const targetLearnerId =
      req.user.role === 'learner'
        ? req.user.userId
        : req.query.userId || req.user.userId;

    const enrollmentFilter = {
      organizationId: orgId,
      ...(mongoose.Types.ObjectId.isValid(targetLearnerId)
        ? { learnerId: new mongoose.Types.ObjectId(targetLearnerId) }
        : {}),
    };
    if (courseId && courseId !== 'all' && mongoose.Types.ObjectId.isValid(courseId)) {
      enrollmentFilter.courseId = new mongoose.Types.ObjectId(courseId);
    }

    const enrollments = await Enrollment.find(enrollmentFilter)
      .populate('courseId', 'title modules isPublished')
      .lean();

    let totalLessons = 0;
    let completedLessons = 0;
    const coursesProgress = [];

    for (const enr of enrollments) {
      if (!enr.courseId) continue;
      const stats = computeCourseLessonStats(enr.courseId, enr.completedLessons);
      totalLessons += stats.totalLessons;
      completedLessons += stats.completedCount;
      coursesProgress.push({
        courseId: String(enr.courseId._id),
        courseTitle: enr.courseId.title,
        completedLessons: stats.completedCount,
        totalLessons: stats.totalLessons,
        completionPercentage: stats.progressPercentage,
      });
    }

    const lessonCompletionPercentage =
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    const attemptFilter = {
      organizationId: orgId,
      learnerId: String(targetLearnerId),
    };
    if (courseId && courseId !== 'all') {
      attemptFilter.courseId = String(courseId);
    }

    const existingQuizIds = await getExistingQuizIdSet(orgId);
    attemptFilter.quizId = { $in: Array.from(existingQuizIds) };

    const allAttempts = await QuizAttempt.find(attemptFilter).sort({ createdAt: -1 }).lean();
    const latestAttempts = selectLatestAttempts(allAttempts);
    const topics = aggregateTopicAccuracy(latestAttempts);

    const totalQuestionsAttempted = topics.reduce((a, t) => a + t.questionsAttempted, 0);
    const totalQuestionsCorrect = topics.reduce((a, t) => a + t.questionsCorrect, 0);
    const averageAccuracy =
      totalQuestionsAttempted > 0
        ? Math.round((totalQuestionsCorrect / totalQuestionsAttempted) * 100)
        : 0;

    const completedTopics = topics.filter((t) => t.accuracyPercentage >= 85).length;
    const focusAreasCount = topics.filter((t) => t.accuracyPercentage < 60).length;

    return res.status(200).json({
      success: true,
      data: {
        lessonCompletionPercentage,
        completedLessons,
        totalLessons,
        enrolledCoursesCount: coursesProgress.length,
        coursesProgress,
        totalTopics: topics.length,
        completedTopics,
        averageAccuracy,
        focusAreasCount,
        totalQuestionsAttempted,
        totalQuestionsCorrect,
        latestQuizzesCount: latestAttempts.length,
        totalQuizSubmissions: allAttempts.length,
        insights: generateInsights(topics),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/instructor
 * Real DB-backed Cohort & Student Analytics scoped to organizationId
 * and assigned courses (or all org courses for admin).
 */
export const getInstructorAnalytics = async (req, res, next) => {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);

    const courseFilter = { organizationId: orgId };
    if (req.user.role === 'instructor') {
      Object.assign(
        courseFilter,
        buildInstructorOwnershipFilter(req.user.userId, req.user.email, {
          includeLegacyAssigned: true,
        })
      );
    }

    const courses = await Course.find(courseFilter).lean();
    const courseIds = courses.map((c) => c._id);
    const courseIdStrings = courseIds.map(String);

    const [enrollments, rawAttempts, existingQuizIds] = await Promise.all([
      Enrollment.find({ organizationId: orgId, courseId: { $in: courseIds } })
        .populate('learnerId', 'name email isActive')
        .populate('courseId', 'title modules')
        .lean(),
      QuizAttempt.find({
        organizationId: orgId,
        courseId: { $in: courseIdStrings },
      })
        .sort({ createdAt: -1 })
        .lean(),
      getExistingQuizIdSet(orgId, courseIdStrings),
    ]);

    const allAttempts = rawAttempts.filter((att) => existingQuizIds.has(String(att.quizId)));
    const latestAttempts = selectLatestAttempts(allAttempts);
    const topicsBreakdown = aggregateTopicAccuracy(latestAttempts);

    // Build per-learner metrics from real enrollments & latest quiz attempts
    const learnerMap = new Map();

    for (const enr of enrollments) {
      if (!enr.learnerId) continue;
      const lid = String(enr.learnerId._id);
      if (!learnerMap.has(lid)) {
        learnerMap.set(lid, {
          learnerId: lid,
          learnerName: enr.learnerId.name,
          learnerEmail: enr.learnerId.email,
          isActive: enr.learnerId.isActive !== false,
          enrolledCourses: 0,
          totalLessons: 0,
          completedLessons: 0,
          attempts: [],
        });
      }
      const l = learnerMap.get(lid);
      l.enrolledCourses += 1;
      if (enr.courseId) {
        const stats = computeCourseLessonStats(enr.courseId, enr.completedLessons);
        l.totalLessons += stats.totalLessons;
        l.completedLessons += stats.completedCount;
      }
    }

    for (const att of latestAttempts) {
      const lid = String(att.learnerId);
      if (!learnerMap.has(lid)) {
        learnerMap.set(lid, {
          learnerId: lid,
          learnerName: att.learnerName || 'Learner',
          learnerEmail: '',
          isActive: true,
          enrolledCourses: 0,
          totalLessons: 0,
          completedLessons: 0,
          attempts: [],
        });
      }
      learnerMap.get(lid).attempts.push(att);
    }

    const learners = Array.from(learnerMap.values()).map((l) => {
      const avgCompletion =
        l.totalLessons > 0 ? Math.round((l.completedLessons / l.totalLessons) * 100) : 0;

      const learnerTopics = aggregateTopicAccuracy(l.attempts);
      const qAttempted = learnerTopics.reduce((a, t) => a + t.questionsAttempted, 0);
      const qCorrect = learnerTopics.reduce((a, t) => a + t.questionsCorrect, 0);
      const avgAccuracy = qAttempted > 0 ? Math.round((qCorrect / qAttempted) * 100) : 0;

      const sortedWeak = [...learnerTopics].sort(
        (a, b) => a.accuracyPercentage - b.accuracyPercentage
      );
      const weakest = sortedWeak[0] || null;

      let status = 'No Attempts Yet';
      if (qAttempted > 0) {
        status = avgAccuracy >= 80 ? 'Excelling' : avgAccuracy >= 60 ? 'On Track' : 'Needs Support';
      } else if (avgCompletion > 0) {
        status = 'On Track';
      }

      return {
        learnerId: l.learnerId,
        learnerName: l.learnerName,
        learnerEmail: l.learnerEmail,
        isActive: l.isActive,
        enrolledCourses: l.enrolledCourses,
        avgCompletion,
        avgAccuracy,
        weakestTopic: weakest ? weakest.topic : 'N/A',
        weakestAccuracy: weakest ? weakest.accuracyPercentage : 0,
        quizzesTaken: l.attempts.length,
        status,
      };
    });

    const topicsNeedingAttention = topicsBreakdown
      .filter((t) => t.accuracyPercentage < 70)
      .sort((a, b) => a.accuracyPercentage - b.accuracyPercentage);

    const learnersWithQuizzes = learners.filter((l) => l.quizzesTaken > 0);
    const cohortAvgAccuracy =
      learnersWithQuizzes.length > 0
        ? Math.round(
            learnersWithQuizzes.reduce((acc, l) => acc + l.avgAccuracy, 0) /
              learnersWithQuizzes.length
          )
        : 0;

    const cohortAvgCompletion =
      learners.length > 0
        ? Math.round(learners.reduce((acc, l) => acc + l.avgCompletion, 0) / learners.length)
        : 0;

    return res.status(200).json({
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
        topicsBreakdown,
        topicsNeedingAttention,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/analytics/admin
 * Admin-only organization-wide analytics using real DB records and Latest Attempt Rule.
 */
export const getAdminAnalytics = async (req, res, next) => {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);

    const [users, courses, enrollments, rawAttempts, existingQuizIds] = await Promise.all([
      User.find({ organizationId: orgId }).select('role isActive').lean(),
      Course.find({ organizationId: orgId }).select('title isPublished modules').lean(),
      Enrollment.find({ organizationId: orgId }).populate('courseId', 'modules').lean(),
      QuizAttempt.find({ organizationId: orgId }).sort({ createdAt: -1 }).lean(),
      getExistingQuizIdSet(orgId),
    ]);

    const allAttempts = rawAttempts.filter((att) => existingQuizIds.has(String(att.quizId)));
    const latestAttempts = selectLatestAttempts(allAttempts);
    const topicAccuracy = aggregateTopicAccuracy(latestAttempts);

    let totalLessonSlots = 0;
    let completedLessonSlots = 0;
    for (const enr of enrollments) {
      if (!enr.courseId) continue;
      const stats = computeCourseLessonStats(enr.courseId, enr.completedLessons);
      totalLessonSlots += stats.totalLessons;
      completedLessonSlots += stats.completedCount;
    }

    const avgLessonCompletion =
      totalLessonSlots > 0 ? Math.round((completedLessonSlots / totalLessonSlots) * 100) : 0;

    const totalQuestionsAttempted = topicAccuracy.reduce((a, t) => a + t.questionsAttempted, 0);
    const totalQuestionsCorrect = topicAccuracy.reduce((a, t) => a + t.questionsCorrect, 0);
    const avgAssessmentAccuracy =
      totalQuestionsAttempted > 0
        ? Math.round((totalQuestionsCorrect / totalQuestionsAttempted) * 100)
        : 0;

    return res.status(200).json({
      success: true,
      data: {
        users: {
          total: users.length,
          active: users.filter((u) => u.isActive !== false).length,
          admins: users.filter((u) => u.role === 'admin').length,
          instructors: users.filter((u) => u.role === 'instructor').length,
          learners: users.filter((u) => u.role === 'learner').length,
        },
        courses: {
          total: courses.length,
          published: courses.filter((c) => c.isPublished !== false).length,
          draft: courses.filter((c) => c.isPublished === false).length,
        },
        enrollments: {
          total: enrollments.length,
          completed: enrollments.filter((e) => e.status === 'completed').length,
        },
        metrics: {
          avgLessonCompletion,
          avgAssessmentAccuracy,
          totalLatestAttempts: latestAttempts.length,
          totalQuizSubmissions: allAttempts.length,
        },
        topicAccuracy,
      },
    });
  } catch (error) {
    next(error);
  }
};
