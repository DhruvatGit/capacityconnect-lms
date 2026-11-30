import mongoose from 'mongoose';
import Quiz, { QuizAttempt } from '../models/Quiz.js';
import Course from '../models/Course.js';
import { recordQuizToAnalytics } from './analytics.controller.js';

// In-memory fallback quizzes when MongoDB is disconnected
const inMemoryQuizzes = [
  {
    _id: 'demo-quiz-1',
    title: 'HTTP & RESTful API Fundamentals Check',
    description: 'Assess your grasp of HTTP status codes, idempotency, and RESTful resource design.',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
    topic: 'Client-Server Architecture & HTTP',
    passingScore: 60,
    createdBy: 'Dr. Sarah Mitchell',
    isPublished: true,
    createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    questions: [
      {
        _id: 'q1-1',
        prompt: 'Which HTTP status code indicates that a new resource was successfully created?',
        options: ['200 OK', '201 Created', '204 No Content', '301 Moved Permanently'],
        correctOptionIndex: 1,
        explanation: '201 Created indicates the request succeeded and led to the creation of a new resource.',
        topic: 'Client-Server Architecture & HTTP',
      },
      {
        _id: 'q1-2',
        prompt: 'Which HTTP methods are considered idempotent by specification?',
        options: ['POST and PATCH', 'GET, PUT, and DELETE', 'POST and GET', 'CONNECT and POST'],
        correctOptionIndex: 1,
        explanation: 'GET, PUT, and DELETE produce the same server state even if executed multiple times.',
        topic: 'Client-Server Architecture & HTTP',
      },
      {
        _id: 'q1-3',
        prompt: 'In Express.js, what function passes control to the next middleware in the pipeline?',
        options: ['res.forward()', 'next()', 'app.continue()', 'req.pipe()'],
        correctOptionIndex: 1,
        explanation: 'Calling next() hands control to the subsequent middleware or error handler.',
        topic: 'Client-Server Architecture & HTTP',
      },
    ],
  },
  {
    _id: 'demo-quiz-2',
    title: 'Distributed Consensus & CAP Theorem Quiz',
    description: 'Practice questions on network partitions, consistency vs availability, and Raft.',
    courseId: 'demo-course-2',
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    topic: 'Distributed Consensus & CAP',
    passingScore: 60,
    createdBy: 'Marcus Vance',
    isPublished: true,
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    questions: [
      {
        _id: 'q2-1',
        prompt: 'According to the CAP theorem, when a network partition occurs, a distributed system must choose between:',
        options: [
          'Consistency and Availability',
          'Concurrency and Atomicity',
          'Caching and Persistence',
          'Latency and Throughput',
        ],
        correctOptionIndex: 0,
        explanation: 'During a network partition (P), a system can guarantee either Consistency (C) or Availability (A), not both.',
        topic: 'Distributed Consensus & CAP',
      },
      {
        _id: 'q2-2',
        prompt: 'In the Raft consensus algorithm, which node role handles all client write requests?',
        options: ['Follower', 'Candidate', 'Leader', 'Observer'],
        correctOptionIndex: 2,
        explanation: 'Raft routes all client writes through the elected Leader, which replicates log entries to Followers.',
        topic: 'Distributed Consensus & CAP',
      },
    ],
  },
  {
    _id: 'demo-quiz-3',
    title: 'Asymptotic Complexity & Balanced Trees',
    description: 'Evaluate time complexity bounds and binary search tree balancing properties.',
    courseId: 'demo-course-3',
    courseTitle: 'Data Structures & Algorithmic Analysis',
    topic: 'Asymptotic Complexity & Trees',
    passingScore: 60,
    createdBy: 'Prof. Elena Rostova',
    isPublished: true,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    questions: [
      {
        _id: 'q3-1',
        prompt: 'What is the worst-case search time complexity of a balanced AVL Tree with n nodes?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correctOptionIndex: 1,
        explanation: 'AVL trees maintain a height of O(log n), guaranteeing logarithmic search time.',
        topic: 'Asymptotic Complexity & Trees',
      },
      {
        _id: 'q3-2',
        prompt: 'Which traversal of a Binary Search Tree yields elements in sorted ascending order?',
        options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
        correctOptionIndex: 1,
        explanation: 'In-order traversal visits Left -> Root -> Right, producing sorted output for a BST.',
        topic: 'Asymptotic Complexity & Trees',
      },
    ],
  },
];

const inMemoryAttempts = [
  {
    _id: 'demo-att-1',
    quizId: 'demo-quiz-1',
    quizTitle: 'HTTP & RESTful API Fundamentals Check',
    courseId: 'demo-course-1',
    courseTitle: 'Full-Stack Web Architecture',
    topic: 'Client-Server Architecture & HTTP',
    learnerId: 'demo-learner-1',
    learnerName: 'Dhruv Prakash',
    score: 3,
    totalQuestions: 3,
    percentage: 100,
    passed: true,
    createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
  },
  {
    _id: 'demo-att-2',
    quizId: 'demo-quiz-2',
    quizTitle: 'Distributed Consensus & CAP Theorem Quiz',
    courseId: 'demo-course-2',
    courseTitle: 'Distributed Systems & Cloud Infrastructure',
    topic: 'Distributed Consensus & CAP',
    learnerId: 'demo-learner-3',
    learnerName: 'Rohan Verma',
    score: 1,
    totalQuestions: 2,
    percentage: 50,
    passed: false,
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
  },
];

const sanitizeQuizForLearner = (quizObj) => {
  const plain = typeof quizObj.toObject === 'function' ? quizObj.toObject() : { ...quizObj };
  return {
    ...plain,
    questions: (plain.questions || []).map((q) => ({
      _id: q._id,
      prompt: q.prompt,
      options: q.options,
      topic: q.topic || plain.topic,
    })),
  };
};

/**
 * GET /api/quizzes
 */
export const getQuizzes = async (req, res, next) => {
  try {
    const { courseId, role = 'learner' } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      let list = [...inMemoryQuizzes];
      if (courseId && courseId !== 'all') {
        list = list.filter((q) => String(q.courseId) === String(courseId));
      }
      const payload = role === 'instructor' ? list : list.map(sanitizeQuizForLearner);
      return res.status(200).json({ success: true, count: payload.length, data: payload });
    }

    const filter = {};
    if (courseId && courseId !== 'all') filter.courseId = String(courseId);
    if (role !== 'instructor') filter.isPublished = true;

    const quizzes = await Quiz.find(filter).sort({ createdAt: -1 });
    const payload = role === 'instructor' ? quizzes : quizzes.map(sanitizeQuizForLearner);
    res.status(200).json({ success: true, count: payload.length, data: payload });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/quizzes/:id
 */
export const getQuizById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role = 'learner' } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      const found = inMemoryQuizzes.find((q) => String(q._id) === String(id));
      if (!found) return res.status(404).json({ success: false, message: 'Quiz not found' });
      return res.status(200).json({
        success: true,
        data: role === 'instructor' ? found : sanitizeQuizForLearner(found),
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid quiz ID' });
    }
    const found = await Quiz.findById(id);
    if (!found) return res.status(404).json({ success: false, message: 'Quiz not found' });

    res.status(200).json({
      success: true,
      data: role === 'instructor' ? found : sanitizeQuizForLearner(found),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/quizzes
 * Instructor creates a quiz
 */
export const createQuiz = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      courseId,
      courseTitle,
      topic,
      passingScore = 60,
      questions = [],
      createdBy = 'Dr. Sarah Mitchell',
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Quiz title is required' });
    }
    if (!courseId) {
      return res.status(400).json({ success: false, message: 'Course selection is required' });
    }
    if (!topic || !topic.trim()) {
      return res.status(400).json({ success: false, message: 'Topic tag is required' });
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one question is required' });
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.prompt || !q.prompt.trim()) {
        return res.status(400).json({ success: false, message: `Question ${i + 1} prompt is required` });
      }
      if (!Array.isArray(q.options) || q.options.filter((o) => o && o.trim()).length < 2) {
        return res.status(400).json({ success: false, message: `Question ${i + 1} needs at least 2 options` });
      }
    }

    const normalizedQuestions = questions.map((q, idx) => ({
      _id: `q-${Date.now()}-${idx}`,
      prompt: q.prompt.trim(),
      options: q.options.map((o) => o.trim()),
      correctOptionIndex: Math.max(0, Number(q.correctOptionIndex) || 0),
      explanation: (q.explanation || '').trim(),
      topic: (q.topic || topic).trim(),
    }));

    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      const created = {
        _id: `demo-quiz-${Date.now()}`,
        title: title.trim(),
        description: description.trim(),
        courseId: String(courseId),
        courseTitle: courseTitle || 'Selected Course',
        topic: topic.trim(),
        passingScore: Math.min(100, Math.max(0, Number(passingScore) || 60)),
        questions: normalizedQuestions,
        createdBy,
        isPublished: true,
        createdAt: new Date().toISOString(),
      };
      inMemoryQuizzes.unshift(created);
      return res.status(201).json({
        success: true,
        message: 'Quiz created and published to learners',
        data: created,
      });
    }

    let resolvedTitle = courseTitle;
    if (!resolvedTitle && mongoose.Types.ObjectId.isValid(courseId)) {
      const c = await Course.findById(courseId);
      if (c) resolvedTitle = c.title;
    }

    const created = await Quiz.create({
      title: title.trim(),
      description: description.trim(),
      courseId: String(courseId),
      courseTitle: resolvedTitle || 'Course',
      topic: topic.trim(),
      passingScore: Math.min(100, Math.max(0, Number(passingScore) || 60)),
      questions: normalizedQuestions.map(({ _id, ...rest }) => rest),
      createdBy,
      isPublished: true,
    });

    res.status(201).json({
      success: true,
      message: 'Quiz created and published to learners',
      data: created,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/quizzes/:id
 */
export const deleteQuiz = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      const idx = inMemoryQuizzes.findIndex((q) => String(q._id) === String(id));
      if (idx === -1) return res.status(404).json({ success: false, message: 'Quiz not found' });
      inMemoryQuizzes.splice(idx, 1);
      return res.status(200).json({ success: true, message: 'Quiz deleted' });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid quiz ID' });
    }
    const deleted = await Quiz.findByIdAndDelete(id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Quiz not found' });

    res.status(200).json({ success: true, message: 'Quiz deleted' });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/quizzes/:id/submit
 * Backend-evaluated quiz submission. Automatically updates Topic-Wise Analytics.
 */
export const submitQuiz = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { answers = [], learnerId = 'demo-learner-1', learnerName = 'Dhruv Prakash' } = req.body;
    const isDbConnected = mongoose.connection.readyState === 1;

    let quiz = null;
    if (!isDbConnected) {
      quiz = inMemoryQuizzes.find((q) => String(q._id) === String(id));
    } else {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ success: false, message: 'Invalid quiz ID' });
      }
      quiz = await Quiz.findById(id);
    }

    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found' });
    }

    const totalQuestions = quiz.questions.length;
    let score = 0;

    const results = quiz.questions.map((q, idx) => {
      const options = Array.isArray(q.options) ? q.options : [];
      const selectedIndex = Array.isArray(answers) ? Number(answers[idx]) : -1;
      const isValidSelection = Number.isInteger(selectedIndex) && selectedIndex >= 0 && selectedIndex < options.length;
      const isCorrect = isValidSelection && selectedIndex === q.correctOptionIndex;
      if (isCorrect) score++;
      return {
        questionId: q._id,
        prompt: q.prompt,
        options,
        selectedOptionIndex: isValidSelection ? selectedIndex : -1,
        selectedOptionText: isValidSelection ? options[selectedIndex] : null,
        correctOptionIndex: q.correctOptionIndex,
        correctOptionText: options[q.correctOptionIndex] ?? null,
        isCorrect,
        explanation: q.explanation || '',
        topic: q.topic || quiz.topic,
      };
    });

    const incorrectCount = totalQuestions - score;
    const percentage = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    const passed = percentage >= (quiz.passingScore || 60);

    const attemptPayload = {
      quizId: String(quiz._id),
      quizTitle: quiz.title,
      courseId: String(quiz.courseId),
      courseTitle: quiz.courseTitle,
      topic: quiz.topic,
      learnerId,
      learnerName,
      score,
      incorrectCount,
      totalQuestions,
      percentage,
      passed,
    };

    if (!isDbConnected) {
      inMemoryAttempts.unshift({
        _id: `demo-att-${Date.now()}`,
        ...attemptPayload,
        createdAt: new Date().toISOString(),
      });
    } else {
      await QuizAttempt.create(attemptPayload);
    }

    // Feed quiz results directly into Topic-Wise Analytics
    const topicProgress = await recordQuizToAnalytics({
      courseId: quiz.courseId,
      courseTitle: quiz.courseTitle,
      topic: quiz.topic,
      questionsAttempted: totalQuestions,
      questionsCorrect: score,
      timeSpentMinutes: Math.max(5, totalQuestions * 3),
      userId: learnerId,
      learnerName,
    });

    res.status(200).json({
      success: true,
      message: passed
        ? `Great job! You passed "${quiz.title}" with ${percentage}%.`
        : `Completed "${quiz.title}" with ${percentage}%. Review explanations and try again.`,
      data: {
        ...attemptPayload,
        passingScore: quiz.passingScore || 60,
        topicProgress,
        results,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/quizzes/attempts/all
 */
export const getQuizAttempts = async (req, res, next) => {
  try {
    const { learnerId } = req.query;
    const isDbConnected = mongoose.connection.readyState === 1;

    if (!isDbConnected) {
      let list = [...inMemoryAttempts];
      if (learnerId) list = list.filter((a) => a.learnerId === learnerId);
      return res.status(200).json({ success: true, count: list.length, data: list });
    }

    const filter = {};
    if (learnerId) filter.learnerId = learnerId;
    const attempts = await QuizAttempt.find(filter).sort({ createdAt: -1 }).limit(50);
    res.status(200).json({ success: true, count: attempts.length, data: attempts });
  } catch (error) {
    next(error);
  }
};
