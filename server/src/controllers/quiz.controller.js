import mongoose from 'mongoose';
import Quiz, { QuizAttempt } from '../models/Quiz.js';
import Course from '../models/Course.js';
import Enrollment from '../models/Enrollment.js';
import StudyMaterial from '../models/StudyMaterial.js';
import { isInstructorAssignedToCourse } from './course.controller.js';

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

function getConfiguredAIProvider() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return {
      configured: true,
      provider: 'gemini',
      apiKey: process.env.GEMINI_API_KEY.trim(),
      model: (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim(),
    };
  }
  if (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()) {
    return {
      configured: true,
      provider: 'openai',
      apiKey: process.env.OPENAI_API_KEY.trim(),
      model: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
    };
  }
  return { configured: false, provider: null, apiKey: null, model: null };
}

function normalizeQuizQuestions(questions, defaultTopic) {
  return questions.map((q) => {
    const rawPrompt = typeof q.prompt === 'string' ? q.prompt : q.questionText;
    const prompt = typeof rawPrompt === 'string' ? rawPrompt.trim() : '';

    const rawOptions = Array.isArray(q.options) ? q.options : [];
    const keptEntries = rawOptions
      .map((opt, idx) => ({
        text: typeof opt === 'string' ? opt.trim() : '',
        wasCorrect: idx === Number(q.correctOptionIndex),
      }))
      .filter((entry) => entry.text.length > 0);

    const remappedIdx = keptEntries.findIndex((entry) => entry.wasCorrect);
    const correctOptionIndex = remappedIdx >= 0 ? remappedIdx : 0;

    return {
      prompt,
      options: keptEntries.map((e) => e.text),
      correctOptionIndex,
      explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
      topic: typeof q.topic === 'string' && q.topic.trim() ? q.topic.trim() : defaultTopic,
    };
  });
}

/**
 * GET /api/quizzes
 * Strictly scoped to organizationId, role, and learner enrollment.
 */
export const getQuizzes = async (req, res, next) => {
  try {
    const { courseId } = req.query;
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const userObjId = new mongoose.Types.ObjectId(req.user.userId);
    const isPrivileged = ['admin', 'instructor'].includes(req.user.role);

    const filter = { organizationId: orgId };

    if (req.user.role === 'learner') {
      const enrollments = await Enrollment.find({
        organizationId: orgId,
        learnerId: userObjId,
      })
        .select('courseId')
        .lean();

      const publishedCourses = await Course.find({
        organizationId: orgId,
        _id: { $in: enrollments.map((e) => e.courseId) },
        isPublished: true,
      })
        .select('_id')
        .lean();

      const allowedIds = publishedCourses.map((c) => String(c._id));
      filter.isPublished = true;

      if (courseId && courseId !== 'all') {
        if (!allowedIds.includes(String(courseId))) {
          return res.status(200).json({ success: true, count: 0, data: [] });
        }
        filter.courseId = String(courseId);
      } else {
        filter.courseId = { $in: allowedIds };
      }
    } else if (req.user.role === 'instructor') {
      const assignedCourses = await Course.find({
        organizationId: orgId,
        $or: [{ instructorId: userObjId }, { assignedInstructors: userObjId }],
      })
        .select('_id')
        .lean();

      const allowedIds = assignedCourses.map((c) => String(c._id));
      if (courseId && courseId !== 'all') {
        if (!allowedIds.includes(String(courseId))) {
          return res.status(200).json({ success: true, count: 0, data: [] });
        }
        filter.courseId = String(courseId);
      } else {
        filter.courseId = { $in: allowedIds };
      }
    } else if (courseId && courseId !== 'all') {
      filter.courseId = String(courseId);
    }

    const quizzes = await Quiz.find(filter).sort({ createdAt: -1 });
    const payload = isPrivileged ? quizzes : quizzes.map(sanitizeQuizForLearner);

    return res.status(200).json({ success: true, count: payload.length, data: payload });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/quizzes/:id
 * Strictly scoped to organizationId, enrollment/assignment, and answer-key protection.
 */
export const getQuizById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid quiz ID' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const quiz = await Quiz.findOne({ _id: id, organizationId: orgId });

    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found in your organization' });
    }

    const isPrivileged = ['admin', 'instructor'].includes(req.user.role);

    if (req.user.role === 'learner') {
      if (!quiz.isPublished) {
        return res.status(403).json({ success: false, message: 'This quiz is not published yet' });
      }
      const course = await Course.findOne({
        _id: quiz.courseId,
        organizationId: orgId,
        isPublished: true,
      });
      const enrollment = course
        ? await Enrollment.findOne({
            organizationId: orgId,
            courseId: course._id,
            learnerId: new mongoose.Types.ObjectId(req.user.userId),
          })
        : null;
      if (!enrollment) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You must be enrolled in this course.',
        });
      }
    } else if (req.user.role === 'instructor') {
      const course = await Course.findOne({ _id: quiz.courseId, organizationId: orgId });
      if (!course || !isInstructorAssignedToCourse(course, req.user.userId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not assigned to manage this quiz.',
        });
      }
    }

    return res.status(200).json({
      success: true,
      data: isPrivileged ? quiz : sanitizeQuizForLearner(quiz),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/quizzes
 * Admin or assigned instructor creates a quiz inside their organization.
 */
export const createQuiz = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      courseId,
      topic,
      passingScore = 60,
      questions = [],
      isPublished = true,
    } = req.body;

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Quiz title is required' });
    }
    if (!courseId || !mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ success: false, message: 'Valid course selection is required' });
    }
    if (typeof topic !== 'string' || !topic.trim()) {
      return res.status(400).json({ success: false, message: 'Topic tag is required' });
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one question is required' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const course = await Course.findOne({ _id: courseId, organizationId: orgId });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found in your organization',
      });
    }

    if (
      req.user.role === 'instructor' &&
      !isInstructorAssignedToCourse(course, req.user.userId)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You are not assigned to manage quizzes for this course.',
      });
    }

    const normalizedQuestions = normalizeQuizQuestions(questions, topic.trim());

    for (let i = 0; i < normalizedQuestions.length; i++) {
      if (!normalizedQuestions[i].prompt) {
        return res.status(400).json({
          success: false,
          message: `Question ${i + 1} prompt is required`,
        });
      }
      if (normalizedQuestions[i].options.length < 2) {
        return res.status(400).json({
          success: false,
          message: `Question ${i + 1} needs at least 2 options`,
        });
      }
    }

    const created = await Quiz.create({
      title: title.trim(),
      description: String(description || '').trim(),
      courseId: String(course._id),
      courseTitle: course.title,
      topic: topic.trim(),
      passingScore: Math.min(100, Math.max(0, Number(passingScore) || 60)),
      questions: normalizedQuestions,
      createdBy: req.user.name,
      createdById: new mongoose.Types.ObjectId(req.user.userId),
      isPublished: Boolean(isPublished),
      organizationId: orgId,
    });

    return res.status(201).json({
      success: true,
      message: created.isPublished
        ? 'Quiz created and published to learners'
        : 'Quiz saved as draft',
      data: created,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/quizzes/:id
 * Admin or assigned instructor updates a quiz or its publish status.
 */
export const updateQuiz = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid quiz ID' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const quiz = await Quiz.findOne({ _id: id, organizationId: orgId });

    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found in your organization' });
    }

    if (req.user.role === 'instructor') {
      const course = await Course.findOne({ _id: quiz.courseId, organizationId: orgId });
      if (!course || !isInstructorAssignedToCourse(course, req.user.userId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not assigned to manage this quiz.',
        });
      }
    }

    const { title, description, topic, passingScore, questions, isPublished } = req.body;

    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ success: false, message: 'Quiz title cannot be empty' });
      }
      quiz.title = title.trim();
    }
    if (description !== undefined) quiz.description = String(description || '').trim();
    if (topic !== undefined) {
      if (typeof topic !== 'string' || !topic.trim()) {
        return res.status(400).json({ success: false, message: 'Topic cannot be empty' });
      }
      quiz.topic = topic.trim();
    }
    if (passingScore !== undefined) {
      quiz.passingScore = Math.min(100, Math.max(0, Number(passingScore) || 60));
    }
    if (isPublished !== undefined) {
      quiz.isPublished = Boolean(isPublished);
    }
    if (questions !== undefined) {
      if (!Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({ success: false, message: 'At least one question is required' });
      }
      const normalized = normalizeQuizQuestions(questions, quiz.topic);
      for (let i = 0; i < normalized.length; i++) {
        if (!normalized[i].prompt || normalized[i].options.length < 2) {
          return res.status(400).json({
            success: false,
            message: `Question ${i + 1} needs a prompt and at least 2 options`,
          });
        }
      }
      quiz.questions = normalized;
    }

    await quiz.save();

    return res.status(200).json({
      success: true,
      message: 'Quiz updated successfully',
      data: quiz,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/quizzes/:id
 * Organization-scoped + course assignment verified.
 */
export const deleteQuiz = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid quiz ID' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const quiz = await Quiz.findOne({ _id: id, organizationId: orgId });

    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found' });
    }

    if (req.user.role === 'instructor') {
      const course = await Course.findOne({ _id: quiz.courseId, organizationId: orgId });
      if (!course || !isInstructorAssignedToCourse(course, req.user.userId)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You are not assigned to manage this quiz.',
        });
      }
    }

    await Quiz.deleteOne({ _id: id, organizationId: orgId });

    return res.status(200).json({ success: true, message: 'Quiz deleted' });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/quizzes/:id/submit (and /:id/attempt)
 * Backend-evaluated quiz submission strictly scoped to organization and learner enrollment.
 */
export const submitQuiz = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ success: false, message: 'Invalid quiz ID' });
    }

    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const quiz = await Quiz.findOne({ _id: id, organizationId: orgId });

    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found in your organization' });
    }

    if (!quiz.isPublished && req.user.role === 'learner') {
      return res.status(403).json({
        success: false,
        message: 'This quiz is currently unpublished and cannot be submitted.',
      });
    }

    if (req.user.role === 'learner') {
      const course = await Course.findOne({
        _id: quiz.courseId,
        organizationId: orgId,
        isPublished: true,
      });
      const enrollment = course
        ? await Enrollment.findOne({
            organizationId: orgId,
            courseId: course._id,
            learnerId: new mongoose.Types.ObjectId(req.user.userId),
          })
        : null;

      if (!enrollment) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You must be enrolled in this course to attempt its quizzes.',
        });
      }
    }

    const { answers = [] } = req.body;
    const learnerId = req.user.userId;
    const learnerName = req.user.name;

    const totalQuestions = quiz.questions.length;
    let score = 0;

    const results = quiz.questions.map((q, idx) => {
      const options = Array.isArray(q.options) ? q.options : [];
      const selectedIndex = Array.isArray(answers) ? Number(answers[idx]) : -1;
      const isValidSelection =
        Number.isInteger(selectedIndex) && selectedIndex >= 0 && selectedIndex < options.length;
      const isCorrect = isValidSelection && selectedIndex === q.correctOptionIndex;
      if (isCorrect) score++;
      return {
        questionId: String(q._id || idx),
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

    const attemptRecord = await QuizAttempt.create({
      organizationId: orgId,
      quizId: String(quiz._id),
      quizTitle: quiz.title,
      courseId: String(quiz.courseId),
      courseTitle: quiz.courseTitle,
      topic: quiz.topic,
      learnerId,
      learnerName,
      score,
      totalQuestions,
      percentage,
      passed,
      questionResults: results.map((r) => ({
        questionId: r.questionId,
        topic: r.topic || quiz.topic,
        selectedOptionIndex: r.selectedOptionIndex,
        correctOptionIndex: r.correctOptionIndex,
        isCorrect: r.isCorrect,
      })),
    });

    return res.status(200).json({
      success: true,
      message: passed
        ? `Great job! You passed "${quiz.title}" with ${percentage}%.`
        : `Completed "${quiz.title}" with ${percentage}%. Review explanations and try again.`,
      data: {
        attemptId: attemptRecord._id,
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
        passingScore: quiz.passingScore || 60,
        createdAt: attemptRecord.createdAt,
        results,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/quizzes/attempts/all
 * Strictly scoped to organizationId, learner identity, or instructor course assignment.
 */
export const getQuizAttempts = async (req, res, next) => {
  try {
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);
    const filter = { organizationId: orgId };

    if (req.user.role === 'learner') {
      filter.learnerId = req.user.userId;
    } else if (req.user.role === 'instructor') {
      const userObjId = new mongoose.Types.ObjectId(req.user.userId);
      const assignedCourses = await Course.find({
        organizationId: orgId,
        $or: [{ instructorId: userObjId }, { assignedInstructors: userObjId }],
      })
        .select('_id')
        .lean();

      filter.courseId = { $in: assignedCourses.map((c) => String(c._id)) };
      if (req.query.learnerId) filter.learnerId = String(req.query.learnerId);
    } else if (req.query.learnerId) {
      filter.learnerId = String(req.query.learnerId);
    }

    const attempts = await QuizAttempt.find(filter).sort({ createdAt: -1 }).limit(100);
    return res.status(200).json({ success: true, count: attempts.length, data: attempts });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/quizzes/ai-status
 * Reports whether an AI provider API key is configured on the server (never exposes the key).
 */
export const getAiStatus = async (req, res) => {
  const ai = getConfiguredAIProvider();
  return res.status(200).json({
    success: true,
    data: {
      configured: ai.configured,
      provider: ai.configured ? ai.provider : null,
    },
  });
};

/**
 * POST /api/quizzes/ai-generate
 * Generates unsaved, unpublished draft MCQ suggestions using a configured AI provider.
 * Fails gracefully when no AI API key is configured on the backend.
 */
export const generateAiQuizDraft = async (req, res, next) => {
  try {
    const ai = getConfiguredAIProvider();
    if (!ai.configured) {
      return res.status(503).json({
        success: false,
        code: 'AI_NOT_CONFIGURED',
        message:
          'AI quiz generation is unavailable because no AI provider API key (GEMINI_API_KEY or OPENAI_API_KEY) is configured on the server.',
      });
    }

    const { topic = '', materialId = '', numQuestions = 3 } = req.body;
    const count = Math.min(10, Math.max(1, Number(numQuestions) || 3));
    const orgId = new mongoose.Types.ObjectId(req.user.organizationId);

    let materialContext = '';
    let resolvedTopic = typeof topic === 'string' ? topic.trim() : '';

    if (materialId) {
      if (!mongoose.Types.ObjectId.isValid(materialId)) {
        return res.status(400).json({ success: false, message: 'Invalid materialId' });
      }
      const material = await StudyMaterial.findOne({ _id: materialId, organizationId: orgId });
      if (!material) {
        return res.status(404).json({
          success: false,
          message: 'Study material not found in your organization',
        });
      }
      if (req.user.role === 'instructor') {
        const course = await Course.findOne({ _id: material.courseId, organizationId: orgId });
        if (!course || !isInstructorAssignedToCourse(course, req.user.userId)) {
          return res.status(403).json({
            success: false,
            message: 'Access denied for this study material',
          });
        }
      }
      resolvedTopic = resolvedTopic || material.topic;
      materialContext = `Material Title: ${material.title}\nTopic: ${material.topic}\nNotes: ${material.content || '(No inline notes provided)'}`;
    }

    if (!resolvedTopic && !materialContext) {
      return res.status(400).json({
        success: false,
        message: 'Provide a topic or select a study material to generate draft questions.',
      });
    }

    const promptText = [
      `Generate ${count} multiple-choice assessment questions for university/corporate learners.`,
      `Topic: ${resolvedTopic || 'General'}`,
      materialContext ? `Reference Study Material:\n${materialContext}` : '',
      'Return ONLY a valid JSON array of objects, where each object has exact keys:',
      '"prompt" (string), "options" (array of 4 strings), "correctOptionIndex" (integer 0-3), "explanation" (string).',
      'Do not include markdown code fences or commentary outside the JSON array.',
    ]
      .filter(Boolean)
      .join('\n\n');

    let rawResponseText = '';

    if (ai.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        ai.model
      )}:generateContent?key=${encodeURIComponent(ai.apiKey)}`;
      const apiRes = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!apiRes.ok) {
        return res.status(502).json({
          success: false,
          message: 'AI provider returned an error while generating draft questions.',
        });
      }
      const data = await apiRes.json();
      rawResponseText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (ai.provider === 'openai') {
      const apiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ai.apiKey}`,
        },
        body: JSON.stringify({
          model: ai.model,
          messages: [{ role: 'user', content: promptText }],
          temperature: 0.4,
        }),
      });
      if (!apiRes.ok) {
        return res.status(502).json({
          success: false,
          message: 'AI provider returned an error while generating draft questions.',
        });
      }
      const data = await apiRes.json();
      rawResponseText = data?.choices?.[0]?.message?.content || '';
    }

    const cleanedJson = rawResponseText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(cleanedJson);
    } catch {
      return res.status(502).json({
        success: false,
        message: 'Could not parse structured MCQ JSON from AI provider response.',
      });
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return res.status(502).json({
        success: false,
        message: 'AI provider did not return valid draft questions.',
      });
    }

    // Sanitize and return unsaved drafts ONLY — never persisted or auto-published
    const draftQuestions = normalizeQuizQuestions(parsed, resolvedTopic || 'General').filter(
      (q) => q.prompt && q.options.length >= 2
    );

    return res.status(200).json({
      success: true,
      message: 'Draft questions generated for review. Review and edit before publishing.',
      data: {
        draft: true,
        published: false,
        topic: resolvedTopic,
        questions: draftQuestions,
      },
    });
  } catch (error) {
    next(error);
  }
};
