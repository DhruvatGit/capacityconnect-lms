import mongoose from 'mongoose';
import StudyMaterial from '../models/StudyMaterial.js';
import Course from '../models/Course.js';

// In-memory fallback store when MongoDB is disconnected
const inMemoryMaterials = [
  {
    _id: 'demo-mat-1',
    title: 'HTTP Request Lifecycle & Status Codes Cheat Sheet',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
    topic: 'Client-Server Architecture & HTTP',
    type: 'lecture_notes',
    content: 'Covers TCP handshakes, HTTP/1.1 vs HTTP/2 multiplexing, idempotent methods (GET, PUT, DELETE), and 2xx/4xx/5xx status semantics.',
    resourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP',
    durationMinutes: 15,
    createdBy: 'Dr. Sarah Mitchell',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    _id: 'demo-mat-2',
    title: 'Express Middleware Pipeline & Error Handling Video',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
    topic: 'RESTful API Design & Express Routing',
    type: 'video',
    content: 'Walkthrough of Express next() chaining, async error wrappers, and centralized error middleware.',
    resourceUrl: 'https://expressjs.com/en/guide/using-middleware.html',
    durationMinutes: 25,
    createdBy: 'Dr. Sarah Mitchell',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    _id: 'demo-mat-3',
    title: 'CAP Theorem & Raft Consensus Visual Slides',
    courseId: 'demo-course-2',
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    topic: 'Distributed Consensus & CAP',
    type: 'slides',
    content: 'Visual breakdown of Consistency, Availability, and Partition Tolerance trade-offs with Raft leader election examples.',
    resourceUrl: 'https://thesecretlivesofdata.com/raft/',
    durationMinutes: 20,
    createdBy: 'Marcus Vance',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    _id: 'demo-mat-4',
    title: 'Asymptotic Complexity & Tree Rotations Reference',
    courseId: 'demo-course-3',
    courseTitle: 'Data Structures & Algorithmic Analysis',
    topic: 'Asymptotic Complexity & Trees',
    type: 'reading',
    content: 'Detailed comparison of AVL vs Red-Black balancing rotations and Master Theorem recurrences.',
    resourceUrl: '',
    durationMinutes: 18,
    createdBy: 'Prof. Elena Rostova',
    createdAt: new Date(Date.now() - 43200000).toISOString(),
  },
];

/**
 * GET /api/materials
 * List study materials (optionally filtered by courseId or topic)
 */
export const getMaterials = async (req, res, next) => {
  try {
    const { courseId, topic } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      let filtered = [...inMemoryMaterials];
      if (courseId && courseId !== 'all') {
        filtered = filtered.filter((m) => String(m.courseId) === String(courseId));
      }
      if (topic) {
        const q = topic.toLowerCase();
        filtered = filtered.filter((m) => m.topic.toLowerCase().includes(q));
      }
      return res.status(200).json({
        success: true,
        count: filtered.length,
        data: filtered,
      });
    }

    const filter = {};
    if (courseId && courseId !== 'all') filter.courseId = courseId;
    if (topic) filter.topic = { $regex: topic, $options: 'i' };

    const materials = await StudyMaterial.find(filter).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: materials.length,
      data: materials,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/materials
 * Create/attach a new study material to a course and topic (Instructor)
 */
export const createMaterial = async (req, res, next) => {
  try {
    const {
      title,
      courseId,
      courseTitle,
      topic,
      type = 'lecture_notes',
      content = '',
      resourceUrl = '',
      durationMinutes = 15,
      createdBy = 'Dr. Sarah Mitchell',
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Material title is required' });
    }
    if (!courseId) {
      return res.status(400).json({ success: false, message: 'Course selection is required' });
    }
    if (!topic || !topic.trim()) {
      return res.status(400).json({ success: false, message: 'Topic tag is required' });
    }

    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      const newMat = {
        _id: `demo-mat-${Date.now()}`,
        title: title.trim(),
        courseId: String(courseId),
        courseTitle: courseTitle || 'Selected Course',
        topic: topic.trim(),
        type,
        content: content.trim(),
        resourceUrl: resourceUrl.trim(),
        durationMinutes: Math.max(1, Number(durationMinutes) || 15),
        createdBy,
        createdAt: new Date().toISOString(),
      };
      inMemoryMaterials.unshift(newMat);
      return res.status(201).json({
        success: true,
        message: 'Study material added successfully',
        data: newMat,
      });
    }

    let resolvedCourseTitle = courseTitle;
    if (!resolvedCourseTitle && mongoose.Types.ObjectId.isValid(courseId)) {
      const course = await Course.findById(courseId);
      if (course) resolvedCourseTitle = course.title;
    }

    const created = await StudyMaterial.create({
      title: title.trim(),
      courseId: String(courseId),
      courseTitle: resolvedCourseTitle || 'Course',
      topic: topic.trim(),
      type,
      content: content.trim(),
      resourceUrl: resourceUrl.trim(),
      durationMinutes: Math.max(1, Number(durationMinutes) || 15),
      createdBy,
    });

    res.status(201).json({
      success: true,
      message: 'Study material added successfully',
      data: created,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/materials/:id
 */
export const deleteMaterial = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      const idx = inMemoryMaterials.findIndex((m) => String(m._id) === String(id));
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Study material not found' });
      }
      inMemoryMaterials.splice(idx, 1);
      return res.status(200).json({ success: true, message: 'Study material removed' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid material ID' });
    }

    const deleted = await StudyMaterial.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Study material not found' });
    }

    res.status(200).json({ success: true, message: 'Study material removed' });
  } catch (error) {
    next(error);
  }
};
