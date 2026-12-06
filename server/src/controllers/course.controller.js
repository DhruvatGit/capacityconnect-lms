import mongoose from 'mongoose';
import Course from '../models/Course.js';
import User from '../models/User.js';
import Enrollment from '../models/Enrollment.js';
import { computeCourseLessonStats } from './enrollment.controller.js';
import { seedCourses } from '../seeds/seedCourses.js';

export function isInstructorAssignedToCourse(course, userId, userEmail = '') {
  if (!course || (!userId && !userEmail)) return false;
  const uid = userId ? String(userId) : '';
  const cleanEmail = typeof userEmail === 'string' ? userEmail.trim().toLowerCase() : '';

  const rawInstructorId = course.instructorId?._id || course.instructorId;
  if (rawInstructorId) {
    return Boolean(uid && String(rawInstructorId) === uid);
  }

  if (cleanEmail && course.instructorEmail) {
    return String(course.instructorEmail).trim().toLowerCase() === cleanEmail;
  }

  if (uid && Array.isArray(course.assignedInstructors)) {
    return course.assignedInstructors.some((id) => String(id) === uid);
  }
  return false;
}

export function buildInstructorOwnershipFilter(
  userId,
  userEmail = '',
  { includeLegacyAssigned = false } = {}
) {
  const userObjId =
    userId && mongoose.Types.ObjectId.isValid(userId)
      ? new mongoose.Types.ObjectId(userId)
      : null;
  const cleanEmail = typeof userEmail === 'string' ? userEmail.trim().toLowerCase() : '';

  const ownerConditions = [];
  if (userObjId) {
    ownerConditions.push({ instructorId: userObjId });
  }
  if (cleanEmail) {
    ownerConditions.push({
      $and: [
        { instructorEmail: cleanEmail },
        {
          $or: [
            ...(userObjId ? [{ instructorId: userObjId }] : []),
            { instructorId: null },
            { instructorId: { $exists: false } },
          ],
        },
      ],
    });
  }
  if (includeLegacyAssigned && userObjId) {
    ownerConditions.push(
      { instructorId: null, assignedInstructors: userObjId },
      { instructorId: { $exists: false }, assignedInstructors: userObjId }
    );
  }

  if (ownerConditions.length === 0) {
    return { _id: null };
  }
  return ownerConditions.length === 1 ? ownerConditions[0] : { $or: ownerConditions };
}

function appendCondition(filter, condition) {
  if (!condition) return;
  if (!filter.$and) {
    filter.$and = [];
  }
  if (filter.$or) {
    filter.$and.push({ $or: filter.$or });
    delete filter.$or;
  }
  filter.$and.push(condition);
}

async function fetchEnrichedCourses(filter, orgId) {
  const courses = await Course.find(filter)
    .populate('instructorId', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  const courseIds = courses.map((c) => c._id);
  const enrollments = await Enrollment.find({
    organizationId: orgId,
    courseId: { $in: courseIds },
  })
    .select('courseId learnerId')
    .lean();

  const countMap = new Map();
  for (const enr of enrollments) {
    const cid = String(enr.courseId);
    countMap.set(cid, (countMap.get(cid) || 0) + 1);
  }

  return courses.map((c) => ({
    ...c,
    instructorEmail: c.instructorEmail || c.instructorId?.email || '',
    enrolledCount: countMap.get(String(c._id)) || 0,
  }));
}

/**
 * Resolves course identifiers and loads the organization-scoped Course document.
 */
export const resolveCourseIdentifiers = async (rawCourseId, organizationId = null) => {
  if (!rawCourseId) return { candidateIds: [], course: null };

  const target = String(rawCourseId);
  const candidateSet = new Set([target]);
  if (mongoose.connection.readyState !== 1) {
    return { candidateIds: Array.from(candidateSet), course: null };
  }

  let course = null;
  if (mongoose.Types.ObjectId.isValid(target)) {
    const query = { _id: new mongoose.Types.ObjectId(target) };
    if (organizationId && mongoose.Types.ObjectId.isValid(organizationId)) {
      query.organizationId = new mongoose.Types.ObjectId(organizationId);
    }
    course = await Course.findOne(query).lean();
    if (course) {
      candidateSet.add(String(course._id));
    }
  }

  return { candidateIds: Array.from(candidateSet), course };
};

/**
 * GET /api/courses
 * Strictly organization-scoped:
 * - Admin: all courses in their organization (or filtered by ?mine=true, ?instructorId, ?instructorEmail)
 * - Instructor: courses in their organization owned by them
 * - Learner: published courses in their organization in which they are enrolled (with live lesson progress)
 */
export const getCourses = async (req, res, next) => {
  try {
    const {
      category,
      search,
      mine,
      own,
      ownerOnly,
      instructorId,
      userId,
      instructorEmail,
    } = req.query;
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const userObjId = new mongoose.Types.ObjectId(req.user.userId);
    const wantsOwnCourses = ['true', '1', 'yes'].includes(
      String(mine || own || ownerOnly || '').toLowerCase()
    );

    const filter = { organizationId: orgId };

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { instructor: { $regex: search, $options: 'i' } },
      ];
    }

    if (req.user.role === 'learner') {
      const enrollments = await Enrollment.find({
        organizationId: orgId,
        learnerId: userObjId,
      }).lean();

      const enrollmentMap = new Map(
        enrollments.map((e) => [String(e.courseId), e])
      );
      const enrolledCourseIds = enrollments.map((e) => e.courseId);

      filter._id = { $in: enrolledCourseIds };
      filter.isPublished = true;

      const courses = await Course.find(filter).sort({ createdAt: -1 }).lean();
      const enriched = courses.map((course) => {
        const enr = enrollmentMap.get(String(course._id));
        const stats = computeCourseLessonStats(course, enr?.completedLessons || []);
        return {
          ...course,
          progress: stats.progressPercentage,
          completedLessonsCount: stats.completedCount,
          totalLessonsCount: stats.totalLessons,
          enrollmentStatus: enr?.status || 'enrolled',
        };
      });

      return res.status(200).json({
        success: true,
        count: enriched.length,
        data: enriched,
      });
    }

    if (req.user.role === 'instructor') {
      const ownershipCondition = buildInstructorOwnershipFilter(
        req.user.userId,
        req.user.email,
        { includeLegacyAssigned: !wantsOwnCourses }
      );
      appendCondition(filter, ownershipCondition);
    } else if (req.user.role === 'admin') {
      if (wantsOwnCourses) {
        appendCondition(
          filter,
          buildInstructorOwnershipFilter(req.user.userId, req.user.email)
        );
      } else {
        const targetInstructorId = instructorId || userId;
        const targetInstructorEmail =
          typeof instructorEmail === 'string' ? instructorEmail.trim().toLowerCase() : '';

        if (targetInstructorId && !mongoose.Types.ObjectId.isValid(targetInstructorId)) {
          return res.status(400).json({ success: false, message: 'Invalid instructorId' });
        }

        if (targetInstructorId || targetInstructorEmail) {
          appendCondition(
            filter,
            buildInstructorOwnershipFilter(targetInstructorId, targetInstructorEmail)
          );
        }
      }
    }

    const enriched = await fetchEnrichedCourses(filter, orgId);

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
 * GET /api/courses/my-courses
 * Returns courses strictly owned by the authenticated instructor (or admin).
 */
export const getMyCourses = async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const filter = { organizationId: orgId };

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { instructor: { $regex: search, $options: 'i' } },
      ];
    }

    appendCondition(
      filter,
      buildInstructorOwnershipFilter(req.user.userId, req.user.email, {
        includeLegacyAssigned: false,
      })
    );

    const enriched = await fetchEnrichedCourses(filter, orgId);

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
 * GET /api/courses/:id
 * Strictly organization-scoped & role/enrollment checked.
 */
export const getCourseById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Course not found (invalid ID format)',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const course = await Course.findOne({ _id: id, organizationId: orgId })
      .populate('instructorId', 'name email role')
      .lean();

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found in your organization',
      });
    }

    if (
      req.user.role === 'instructor' &&
      !isInstructorAssignedToCourse(course, req.user.userId, req.user.email)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not assigned to manage this course.',
      });
    }

    if (req.user.role === 'learner') {
      if (!course.isPublished) {
        return res.status(403).json({
          success: false,
          message: 'This course is not currently published.',
        });
      }

      const enrollment = await Enrollment.findOne({
        organizationId: orgId,
        courseId: course._id,
        learnerId: new mongoose.Types.ObjectId(req.user.userId),
      }).lean();

      if (!enrollment) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not enrolled in this course.',
        });
      }

      const completedSet = new Set((enrollment.completedLessons || []).map(String));
      const modulesWithProgress = (course.modules || []).map((mod) => ({
        ...mod,
        lessons: (mod.lessons || []).map((lesson) => ({
          ...lesson,
          isCompleted: completedSet.has(String(lesson._id)),
        })),
      }));

      const stats = computeCourseLessonStats(course, enrollment.completedLessons || []);

      return res.status(200).json({
        success: true,
        data: {
          ...course,
          modules: modulesWithProgress,
          progress: stats.progressPercentage,
          completedLessonsCount: stats.completedCount,
          totalLessonsCount: stats.totalLessons,
          completedLessons: enrollment.completedLessons || [],
        },
      });
    }

    return res.status(200).json({
      success: true,
      data: course,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/courses
 * Creates a course strictly inside req.user.organizationId.
 */
export const createCourse = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category = 'Engineering',
      instructor,
      instructorId,
      instructorEmail,
      level = 'Beginner',
      duration = '4 weeks',
      thumbnailUrl,
      isPublished = true,
      modules = [],
    } = req.body;

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Course title is required',
      });
    }

    if (typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Course description is required',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    let resolvedInstructorId = null;
    let resolvedInstructorName = (instructor && instructor.trim()) || req.user.name;
    let resolvedInstructorEmail = '';
    let assignedInstructors = [];

    if (req.user.role === 'instructor') {
      resolvedInstructorId = new mongoose.Types.ObjectId(req.user.userId);
      resolvedInstructorName = req.user.name;
      resolvedInstructorEmail = (req.user.email || '').trim().toLowerCase();
      assignedInstructors = [resolvedInstructorId];
    } else if (req.user.role === 'admin' && instructorId) {
      if (!mongoose.Types.ObjectId.isValid(instructorId)) {
        return res.status(400).json({ success: false, message: 'Invalid instructorId' });
      }
      const targetUser = await User.findOne({
        _id: instructorId,
        organizationId: orgId,
        role: { $in: ['instructor', 'admin'] },
        isActive: { $ne: false },
      });
      if (!targetUser) {
        return res.status(404).json({
          success: false,
          message: 'Assigned instructor not found or inactive in your organization',
        });
      }
      resolvedInstructorId = targetUser._id;
      resolvedInstructorName = targetUser.name;
      resolvedInstructorEmail = (targetUser.email || '').trim().toLowerCase();
      assignedInstructors = [targetUser._id];
    } else if (
      req.user.role === 'admin' &&
      typeof instructorEmail === 'string' &&
      instructorEmail.trim()
    ) {
      const cleanEmail = instructorEmail.trim().toLowerCase();
      const targetUser = await User.findOne({
        email: cleanEmail,
        organizationId: orgId,
        role: { $in: ['instructor', 'admin'] },
        isActive: { $ne: false },
      });
      if (!targetUser) {
        return res.status(404).json({
          success: false,
          message: 'Assigned instructor not found or inactive in your organization',
        });
      }
      resolvedInstructorId = targetUser._id;
      resolvedInstructorName = targetUser.name;
      resolvedInstructorEmail = (targetUser.email || cleanEmail).trim().toLowerCase();
      assignedInstructors = [targetUser._id];
    }

    const initialModules =
      Array.isArray(modules) && modules.length > 0
        ? modules
        : [
            {
              title: 'Module 1: Introduction and Core Concepts',
              order: 1,
              lessons: [
                {
                  title: 'Welcome & Overview',
                  duration: '10 mins',
                  topic: 'Orientation',
                  isCompleted: false,
                },
              ],
            },
          ];

    const newCourse = await Course.create({
      title: title.trim(),
      description: description.trim(),
      category: String(category).trim() || 'Engineering',
      instructor: resolvedInstructorName,
      instructorId: resolvedInstructorId || undefined,
      instructorEmail: resolvedInstructorEmail,
      assignedInstructors,
      level,
      duration,
      thumbnailUrl:
        thumbnailUrl ||
        'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
      modules: initialModules,
      organizationId: orgId,
      progress: 0,
      isPublished: Boolean(isPublished),
    });

    return res.status(201).json({
      success: true,
      message: 'Course created successfully',
      data: newCourse,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/courses/:id
 * Updates a course strictly scoped to req.user.organizationId and instructor assignment.
 */
export const updateCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Course not found (invalid ID format)',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const existingCourse = await Course.findOne({ _id: id, organizationId: orgId });

    if (!existingCourse) {
      return res.status(404).json({
        success: false,
        message: 'Course not found in your organization',
      });
    }

    if (
      req.user.role === 'instructor' &&
      !isInstructorAssignedToCourse(existingCourse, req.user.userId, req.user.email)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not assigned to manage this course.',
      });
    }

    const {
      title,
      description,
      category,
      instructor,
      instructorId,
      level,
      duration,
      thumbnailUrl,
      isPublished,
      modules,
    } = req.body;

    const updateFields = {};
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Course title cannot be empty',
        });
      }
      updateFields.title = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || !description.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Course description cannot be empty',
        });
      }
      updateFields.description = description.trim();
    }

    if (category !== undefined) updateFields.category = String(category).trim();
    if (instructor !== undefined) updateFields.instructor = String(instructor).trim();
    if (level !== undefined) updateFields.level = level;
    if (duration !== undefined) updateFields.duration = duration;
    if (thumbnailUrl !== undefined) updateFields.thumbnailUrl = thumbnailUrl;
    if (isPublished !== undefined) updateFields.isPublished = Boolean(isPublished);
    if (modules !== undefined) {
      if (!Array.isArray(modules)) {
        return res.status(400).json({
          success: false,
          message: 'Course modules must be an array',
        });
      }

      const sanitizedModules = [];
      for (let mIdx = 0; mIdx < modules.length; mIdx++) {
        const mod = modules[mIdx] || {};
        const modTitle = typeof mod.title === 'string' ? mod.title.trim() : '';
        if (!modTitle) {
          return res.status(400).json({
            success: false,
            message: `Module ${mIdx + 1} title is required`,
          });
        }

        const rawLessons = Array.isArray(mod.lessons) ? mod.lessons : [];
        const sanitizedLessons = [];
        for (let lIdx = 0; lIdx < rawLessons.length; lIdx++) {
          const l = rawLessons[lIdx] || {};
          const lessonTitle = typeof l.title === 'string' ? l.title.trim() : '';
          if (!lessonTitle) {
            return res.status(400).json({
              success: false,
              message: `Lesson/Topic title is required in "${modTitle}" (item ${lIdx + 1})`,
            });
          }

          const lessonEntry = {
            title: lessonTitle,
            duration: typeof l.duration === 'string' && l.duration.trim() ? l.duration.trim() : '15 mins',
            content: typeof l.content === 'string' ? l.content : '',
            videoUrl: typeof l.videoUrl === 'string' ? l.videoUrl.trim() : '',
            videoTitle: typeof l.videoTitle === 'string' ? l.videoTitle.trim() : '',
            topic: typeof l.topic === 'string' && l.topic.trim() ? l.topic.trim() : 'General',
            resourceUrl: typeof l.resourceUrl === 'string' ? l.resourceUrl.trim() : '',
            materialType: l.materialType || 'lecture_notes',
            quizId: typeof l.quizId === 'string' ? l.quizId : '',
            isCompleted: Boolean(l.isCompleted),
          };
          if (l._id && mongoose.Types.ObjectId.isValid(l._id)) {
            lessonEntry._id = l._id;
          }
          sanitizedLessons.push(lessonEntry);
        }

        const moduleEntry = {
          title: modTitle,
          order: Number.isFinite(Number(mod.order)) ? Number(mod.order) : mIdx + 1,
          lessons: sanitizedLessons,
        };
        if (mod._id && mongoose.Types.ObjectId.isValid(mod._id)) {
          moduleEntry._id = mod._id;
        }
        sanitizedModules.push(moduleEntry);
      }

      updateFields.modules = sanitizedModules;
    }

    if (req.user.role === 'admin' && instructorId !== undefined) {
      if (!instructorId) {
        updateFields.instructorId = null;
        updateFields.instructorEmail = '';
        updateFields.assignedInstructors = [];
      } else {
        if (!mongoose.Types.ObjectId.isValid(instructorId)) {
          return res.status(400).json({ success: false, message: 'Invalid instructorId' });
        }
        const targetInstructor = await User.findOne({
          _id: instructorId,
          organizationId: orgId,
          role: { $in: ['instructor', 'admin'] },
          isActive: { $ne: false },
        });
        if (!targetInstructor) {
          return res.status(404).json({
            success: false,
            message: 'Assigned instructor not found in your organization',
          });
        }
        updateFields.instructorId = targetInstructor._id;
        updateFields.instructor = targetInstructor.name;
        updateFields.instructorEmail = (targetInstructor.email || '').trim().toLowerCase();
        updateFields.assignedInstructors = [targetInstructor._id];
      }
    }

    const updatedCourse = await Course.findOneAndUpdate(
      { _id: id, organizationId: orgId },
      { $set: updateFields },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      message: 'Course updated successfully',
      data: updatedCourse,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/courses/:id/assign-instructor
 * Admin-only: Assigns an instructor within the same organization to a course.
 */
export const assignInstructor = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { instructorId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }
    if (!mongoose.Types.ObjectId.isValid(instructorId)) {
      return res.status(400).json({ success: false, message: 'Valid instructorId is required' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);

    const [course, instructorUser] = await Promise.all([
      Course.findOne({ _id: id, organizationId: orgId }),
      User.findOne({ _id: instructorId, organizationId: orgId }),
    ]);

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found in your organization' });
    }

    if (!instructorUser) {
      return res.status(404).json({ success: false, message: 'Instructor not found in your organization' });
    }

    if (!['instructor', 'admin'].includes(instructorUser.role)) {
      return res.status(400).json({
        success: false,
        message: 'Only users with instructor or admin role can be assigned to teach a course',
      });
    }

    if (instructorUser.isActive === false) {
      return res.status(400).json({
        success: false,
        message: 'Cannot assign a deactivated user to a course',
      });
    }

    course.instructorId = instructorUser._id;
    course.instructor = instructorUser.name;
    course.instructorEmail = (instructorUser.email || '').trim().toLowerCase();
    course.assignedInstructors = [instructorUser._id];
    await course.save();

    return res.status(200).json({
      success: true,
      message: `Assigned ${instructorUser.name} to "${course.title}"`,
      data: course,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/courses/:id
 * Deletes a course strictly scoped to organization and instructor assignment.
 */
export const deleteCourse = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Course not found (invalid ID format)',
      });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const existing = await Course.findOne({ _id: id, organizationId: orgId });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Course not found in your organization',
      });
    }

    if (
      req.user.role === 'instructor' &&
      !isInstructorAssignedToCourse(existing, req.user.userId, req.user.email)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not assigned to manage this course.',
      });
    }

    await Course.deleteOne({ _id: id, organizationId: orgId });
    await Enrollment.deleteMany({ courseId: id, organizationId: orgId });

    return res.status(200).json({
      success: true,
      message: `Course "${existing.title}" deleted successfully`,
      data: { _id: existing._id, title: existing.title },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/courses/seed
 * Seeds demonstration courses inside the user's organization, owned by the requesting instructor/admin.
 */
export const triggerSeedCourses = async (req, res, next) => {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    await seedCourses(orgId, req.user);

    const filter = { organizationId: orgId };
    if (req.user.role === 'instructor') {
      appendCondition(
        filter,
        buildInstructorOwnershipFilter(req.user.userId, req.user.email, {
          includeLegacyAssigned: false,
        })
      );
    }

    const allCourses = await fetchEnrichedCourses(filter, orgId);

    return res.status(200).json({
      success: true,
      message: 'Organization courses synchronized',
      count: allCourses.length,
      data: allCourses,
    });
  } catch (error) {
    next(error);
  }
};
