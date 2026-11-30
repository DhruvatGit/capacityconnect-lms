import mongoose from 'mongoose';
import Course from '../models/Course.js';
import { seedCourses, demoCourses } from '../seeds/seedCourses.js';

// In-memory fallback store used ONLY when MongoDB is disconnected
let inMemoryCourses = demoCourses.map((c, idx) => ({
  _id: `demo-course-${idx + 1}`,
  ...c,
  createdAt: new Date(Date.now() - 86400000 * (4 - idx)).toISOString(),
}));

const DEMO_COURSE_ID_REGEX = /^demo-course-(\d+)$/;

/**
 * Finds an in-memory course matching across _id and id.
 */
export const findInMemoryCourseById = (courseId) => {
  if (!courseId) return null;
  const target = String(courseId);
  return (
    inMemoryCourses.find(
      (c) => String(c._id) === target || (c.id !== undefined && String(c.id) === target)
    ) || null
  );
};

/**
 * Resolves all known identifiers (id, _id, demo-course alias) and course metadata
 * for a given raw courseId across both MongoDB and in-memory fallback modes.
 */
export const resolveCourseIdentifiers = async (rawCourseId) => {
  if (!rawCourseId) return { candidateIds: [], course: null };

  const target = String(rawCourseId);
  const candidateSet = new Set([target]);
  const isDbConnected = mongoose.connection.readyState === 1;

  if (!isDbConnected) {
    const course = findInMemoryCourseById(target);
    if (course) {
      if (course._id) candidateSet.add(String(course._id));
      if (course.id) candidateSet.add(String(course.id));
    }
    return { candidateIds: Array.from(candidateSet), course };
  }

  let course = null;
  if (mongoose.Types.ObjectId.isValid(target)) {
    course = await Course.findById(target).lean();
    if (course) {
      candidateSet.add(String(course._id));
      const demoIdx = demoCourses.findIndex(
        (dc) => dc.title.toLowerCase() === String(course.title || '').toLowerCase()
      );
      if (demoIdx !== -1) {
        candidateSet.add(`demo-course-${demoIdx + 1}`);
      }
    }
  } else {
    const demoMatch = target.match(DEMO_COURSE_ID_REGEX);
    if (demoMatch) {
      const idx = Number(demoMatch[1]) - 1;
      const template = demoCourses[idx];
      if (template) {
        course = await Course.findOne({ title: template.title }).lean();
        if (course) {
          candidateSet.add(String(course._id));
        } else {
          course = { _id: target, title: template.title };
        }
      }
    }
  }

  return { candidateIds: Array.from(candidateSet), course };
};

/**
 * GET /api/courses
 * Returns courses stored in MongoDB.
 * 
 * DEMO NOTE:
 * In the final production architecture, this endpoint will enforce:
 * 1. Bearer JWT authentication (authMiddleware).
 * 2. Organization-level scoping ({ organizationId: req.user.organizationId }).
 * For this initial prototype demo, all active demonstration courses are returned.
 */
export const getCourses = async (req, res, next) => {
  try {
    const { category, search } = req.query;

    if (mongoose.connection.readyState !== 1) {
      let list = inMemoryCourses.filter((c) => c.isPublished !== false);
      if (category && category !== 'All') {
        list = list.filter((c) => c.category === category);
      }
      if (search) {
        const q = search.toLowerCase();
        list = list.filter(
          (c) =>
            (c.title || '').toLowerCase().includes(q) ||
            (c.description || '').toLowerCase().includes(q) ||
            (c.instructor || '').toLowerCase().includes(q)
        );
      }
      return res.status(200).json({ success: true, count: list.length, data: list });
    }

    const filter = { isPublished: true };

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

    const courses = await Course.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: courses.length,
      data: courses,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/courses/:id
 * Returns a specific course by ID, including its syllabus modules and lessons.
 */
export const getCourseById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState !== 1) {
      const course = findInMemoryCourseById(id);
      if (!course) {
        return res.status(404).json({ success: false, message: 'Course not found' });
      }
      return res.status(200).json({ success: true, data: course });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const demoMatch = String(id).match(DEMO_COURSE_ID_REGEX);
      if (demoMatch) {
        const idx = Number(demoMatch[1]) - 1;
        const template = demoCourses[idx];
        if (template) {
          const demoCourseDoc = await Course.findOne({ title: template.title });
          if (demoCourseDoc) {
            return res.status(200).json({ success: true, data: demoCourseDoc });
          }
        }
      }
      return res.status(404).json({
        success: false,
        message: 'Course not found (invalid ID format)',
      });
    }

    const course = await Course.findById(id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found',
      });
    }

    res.status(200).json({
      success: true,
      data: course,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/courses
 * Validates and creates a new course in MongoDB.
 * 
 * DEMO NOTE:
 * Organization scoping and Instructor ownership checks are planned for Milestone 2.
 * Currently uses demo defaults for fast, functional prototyping.
 */
export const createCourse = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category = 'Engineering',
      instructor = 'Lead Instructor',
      level = 'Beginner',
      duration = '4 weeks',
      thumbnailUrl,
      modules = [],
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Course title is required',
      });
    }

    if (!description || !description.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Course description is required',
      });
    }

    // Default syllabus if none provided
    const initialModules = modules.length > 0 ? modules : [
      {
        title: 'Module 1: Introduction and Core Concepts',
        order: 1,
        lessons: [
          { title: 'Welcome & Overview', duration: '10 mins', topic: 'Orientation', isCompleted: false },
          { title: 'Foundational Principles', duration: '20 mins', topic: 'Core Concepts', isCompleted: false },
        ],
      },
    ];

    if (mongoose.connection.readyState !== 1) {
      const newCourse = {
        _id: `demo-course-${Date.now()}`,
        title: title.trim(),
        description: description.trim(),
        category: category.trim(),
        instructor: instructor.trim(),
        level,
        duration,
        thumbnailUrl: thumbnailUrl || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
        modules: initialModules,
        organizationId: 'org-demo-default',
        progress: 0,
        isPublished: true,
        createdAt: new Date().toISOString(),
      };
      inMemoryCourses.unshift(newCourse);
      return res.status(201).json({
        success: true,
        message: 'Course created successfully',
        data: newCourse,
      });
    }

    const newCourse = await Course.create({
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      instructor: instructor.trim(),
      level,
      duration,
      thumbnailUrl: thumbnailUrl || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
      modules: initialModules,
      organizationId: 'org-demo-default',
      progress: 0,
      isPublished: true,
    });

    res.status(201).json({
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
 * Updates permitted fields of a course in MongoDB.
 *
 * SECURITY NOTE:
 * This endpoint is currently unauthenticated (prototype stage).
 * In the production architecture it will require:
 *   1. Bearer JWT authentication (authMiddleware).
 *   2. Role check: admin or the course's owning instructor only.
 *   3. Organization-level scoping to prevent cross-org modifications.
 */
export const updateCourse = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState !== 1) {
      const idx = inMemoryCourses.findIndex((c) => String(c._id) === String(id));
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Course not found' });
      }
      inMemoryCourses[idx] = { ...inMemoryCourses[idx], ...req.body };
      return res.status(200).json({
        success: true,
        message: 'Course updated successfully',
        data: inMemoryCourses[idx],
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Course not found (invalid ID format)',
      });
    }

    const {
      title,
      description,
      category,
      instructor,
      level,
      duration,
      thumbnailUrl,
      isPublished,
      modules,
    } = req.body;

    const updateFields = {};
    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Course title cannot be empty',
        });
      }
      updateFields.title = title.trim();
    }

    if (description !== undefined) {
      if (!description.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Course description cannot be empty',
        });
      }
      updateFields.description = description.trim();
    }

    if (category !== undefined) updateFields.category = category.trim();
    if (instructor !== undefined) updateFields.instructor = instructor.trim();
    if (level !== undefined) updateFields.level = level;
    if (duration !== undefined) updateFields.duration = duration;
    if (thumbnailUrl !== undefined) updateFields.thumbnailUrl = thumbnailUrl;
    if (isPublished !== undefined) updateFields.isPublished = Boolean(isPublished);
    if (modules !== undefined && Array.isArray(modules)) updateFields.modules = modules;

    const updatedCourse = await Course.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true, runValidators: true }
    );

    if (!updatedCourse) {
      return res.status(404).json({
        success: false,
        message: 'Course not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Course updated successfully',
      data: updatedCourse,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/courses/:id
 * Permanently removes a course document from MongoDB by its ObjectId.
 *
 * SECURITY NOTE:
 * This endpoint is currently unauthenticated (prototype stage).
 * In the production architecture it will require:
 *   1. Bearer JWT authentication (authMiddleware).
 *   2. Role check: admin or the course's owning instructor only.
 *   3. Organization-level scoping to prevent cross-org deletions.
 */
export const deleteCourse = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (mongoose.connection.readyState !== 1) {
      const idx = inMemoryCourses.findIndex((c) => String(c._id) === String(id));
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Course not found' });
      }
      const [removed] = inMemoryCourses.splice(idx, 1);
      return res.status(200).json({
        success: true,
        message: `Course "${removed.title}" deleted successfully`,
        data: { _id: removed._id, title: removed.title },
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({
        success: false,
        message: 'Course not found (invalid ID format)',
      });
    }

    const deleted = await Course.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Course not found',
      });
    }

    res.status(200).json({
      success: true,
      message: `Course "${deleted.title}" deleted successfully`,
      data: { _id: deleted._id, title: deleted.title },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/courses/seed
 * Seed helper to populate initial courses without duplicates.
 */
export const triggerSeedCourses = async (req, res, next) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      inMemoryCourses = demoCourses.map((c, idx) => ({
        _id: `demo-course-${idx + 1}`,
        ...c,
        createdAt: new Date(Date.now() - 86400000 * (4 - idx)).toISOString(),
      }));
      return res.status(200).json({
        success: true,
        message: 'Demo courses refreshed',
        count: inMemoryCourses.length,
        data: inMemoryCourses,
      });
    }

    const result = await seedCourses();
    const allCourses = await Course.find({ isPublished: true });

    res.status(200).json({
      success: true,
      message: 'Database seed executed',
      count: allCourses.length,
      data: allCourses,
    });
  } catch (error) {
    next(error);
  }
};

