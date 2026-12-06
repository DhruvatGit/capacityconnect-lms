import mongoose from 'mongoose';
import Enrollment from '../models/Enrollment.js';
import Course from '../models/Course.js';
import User from '../models/User.js';
import { buildInstructorOwnershipFilter } from './course.controller.js';

export function computeCourseLessonStats(course, completedLessonIds = []) {
  const lessonIds = [];
  for (const mod of course?.modules || []) {
    for (const lesson of mod?.lessons || []) {
      if (lesson?._id) {
        lessonIds.push(String(lesson._id));
      }
    }
  }
  const completedSet = new Set((completedLessonIds || []).map(String));
  const totalLessons = lessonIds.length;
  const completedCount = lessonIds.filter((id) => completedSet.has(id)).length;
  const progressPercentage =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return { totalLessons, completedCount, progressPercentage };
}

/**
 * GET /api/enrollments
 * - Admin: all enrollments in organization (optional ?courseId or ?learnerId)
 * - Instructor: enrollments for courses assigned to this instructor
 * - Learner: their own enrollments in organization
 */
export const listEnrollments = async (req, res, next) => {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const filter = { organizationId: orgId };

    if (req.query.courseId && mongoose.Types.ObjectId.isValid(req.query.courseId)) {
      filter.courseId = new mongoose.Types.ObjectId(req.query.courseId);
    }

    if (req.user.role === 'learner') {
      filter.learnerId = new mongoose.Types.ObjectId(req.user.userId);
    } else if (req.user.role === 'instructor') {
      const assignedCourses = await Course.find({
        organizationId: orgId,
        ...buildInstructorOwnershipFilter(req.user.userId, req.user.email, {
          includeLegacyAssigned: true,
        }),
      }).select('_id');

      const allowedCourseIds = assignedCourses.map((c) => c._id);
      if (filter.courseId) {
        if (!allowedCourseIds.some((cid) => cid.equals(filter.courseId))) {
          return res.status(403).json({
            success: false,
            message: 'You are not assigned to this course',
          });
        }
      } else {
        filter.courseId = { $in: allowedCourseIds };
      }
    } else if (req.query.learnerId && mongoose.Types.ObjectId.isValid(req.query.learnerId)) {
      filter.learnerId = new mongoose.Types.ObjectId(req.query.learnerId);
    }

    const enrollments = await Enrollment.find(filter)
      .populate('learnerId', 'name email role isActive')
      .populate('courseId', 'title category level instructor modules isPublished')
      .sort({ enrolledAt: -1 });

    const enriched = enrollments.map((enr) => {
      const course = enr.courseId;
      const stats = course
        ? computeCourseLessonStats(course, enr.completedLessons)
        : { totalLessons: 0, completedCount: 0, progressPercentage: enr.progressPercentage };

      return {
        _id: enr._id,
        organizationId: enr.organizationId,
        courseId: course?._id || enr.courseId,
        courseTitle: course?.title || 'Course',
        courseCategory: course?.category || '',
        isPublished: course?.isPublished !== false,
        learnerId: enr.learnerId?._id || enr.learnerId,
        learnerName: enr.learnerId?.name || 'Learner',
        learnerEmail: enr.learnerId?.email || '',
        learnerActive: enr.learnerId?.isActive !== false,
        completedLessons: enr.completedLessons || [],
        completedLessonsCount: stats.completedCount,
        totalLessonsCount: stats.totalLessons,
        progressPercentage: stats.progressPercentage,
        status: stats.progressPercentage === 100 && stats.totalLessons > 0 ? 'completed' : enr.status,
        enrolledAt: enr.enrolledAt,
        completedAt: enr.completedAt,
      };
    });

    return res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/enrollments
 * Admin-only: Enrolls a learner into a course within the same organization.
 */
export const enrollLearner = async (req, res, next) => {
  try {
    const { courseId, learnerId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(courseId) || !mongoose.Types.ObjectId.isValid(learnerId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid courseId and learnerId are required',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const [course, learner] = await Promise.all([
      Course.findOne({ _id: courseId, organizationId: orgId }),
      User.findOne({ _id: learnerId, organizationId: orgId }),
    ]);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found in your organization',
      });
    }

    if (!learner) {
      return res.status(404).json({
        success: false,
        message: 'Learner not found in your organization',
      });
    }

    if (learner.role !== 'learner') {
      return res.status(400).json({
        success: false,
        message: 'Only users with the "learner" role can be enrolled in courses',
      });
    }

    if (learner.isActive === false) {
      return res.status(400).json({
        success: false,
        message: 'Cannot enroll a deactivated learner',
      });
    }

    const existing = await Enrollment.findOne({
      organizationId: orgId,
      courseId: course._id,
      learnerId: learner._id,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: `${learner.name} is already enrolled in "${course.title}"`,
      });
    }

    const enrollment = await Enrollment.create({
      organizationId: orgId,
      courseId: course._id,
      learnerId: learner._id,
      enrolledBy: new mongoose.Types.ObjectId(req.user.userId),
      completedLessons: [],
      progressPercentage: 0,
      status: 'enrolled',
    });

    return res.status(201).json({
      success: true,
      message: `${learner.name} enrolled in "${course.title}"`,
      data: enrollment,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Learner is already enrolled in this course',
      });
    }
    next(error);
  }
};

/**
 * DELETE /api/enrollments/:id
 * Admin-only: Removes a learner enrollment within the admin's organization.
 */
export const removeEnrollment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Enrollment not found' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const deleted = await Enrollment.findOneAndDelete({ _id: id, organizationId: orgId });

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Enrollment not found' });
    }

    return res.status(200).json({
      success: true,
      message: 'Learner unenrolled successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/enrollments/:courseId/lessons/:lessonId/toggle
 * Learner-only: Persistently toggles lesson completion and updates progress percentage.
 */
export const toggleLessonCompletion = async (req, res, next) => {
  try {
    const { courseId, lessonId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const learnerObjId = new mongoose.Types.ObjectId(req.user.userId);
    const courseObjId = new mongoose.Types.ObjectId(courseId);

    const [course, enrollment] = await Promise.all([
      Course.findOne({ _id: courseObjId, organizationId: orgId, isPublished: true }),
      Enrollment.findOne({ organizationId: orgId, courseId: courseObjId, learnerId: learnerObjId }),
    ]);

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found or unpublished' });
    }

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: 'You are not enrolled in this course',
      });
    }

    // Verify the lessonId belongs to this course
    let lessonFound = false;
    for (const mod of course.modules || []) {
      for (const lesson of mod.lessons || []) {
        if (String(lesson._id) === String(lessonId)) {
          lessonFound = true;
          break;
        }
      }
      if (lessonFound) break;
    }

    if (!lessonFound) {
      return res.status(404).json({
        success: false,
        message: 'Lesson not found in this course',
      });
    }

    const lessonKey = String(lessonId);
    const currentSet = new Set((enrollment.completedLessons || []).map(String));
    let isCompleted;

    if (currentSet.has(lessonKey)) {
      currentSet.delete(lessonKey);
      isCompleted = false;
    } else {
      currentSet.add(lessonKey);
      isCompleted = true;
    }

    enrollment.completedLessons = Array.from(currentSet);
    const stats = computeCourseLessonStats(course, enrollment.completedLessons);

    enrollment.progressPercentage = stats.progressPercentage;
    if (stats.progressPercentage === 100 && stats.totalLessons > 0) {
      enrollment.status = 'completed';
      if (!enrollment.completedAt) enrollment.completedAt = new Date();
    } else {
      enrollment.status = 'enrolled';
      enrollment.completedAt = null;
    }

    await enrollment.save();

    return res.status(200).json({
      success: true,
      message: isCompleted ? 'Lesson marked as completed' : 'Lesson marked as incomplete',
      data: {
        lessonId: lessonKey,
        isCompleted,
        completedLessons: enrollment.completedLessons,
        completedLessonsCount: stats.completedCount,
        totalLessonsCount: stats.totalLessons,
        progressPercentage: stats.progressPercentage,
        courseCompleted: enrollment.status === 'completed',
      },
    });
  } catch (error) {
    next(error);
  }
};
