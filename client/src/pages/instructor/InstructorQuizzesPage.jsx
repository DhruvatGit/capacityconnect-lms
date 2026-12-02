import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  Plus,
  Trash2,
  CheckCircle2,
  HelpCircle,
  BookOpen,
  Sparkles,
  AlertCircle,
  Eye,
  EyeOff,
  Edit2,
  Save,
  X,
} from 'lucide-react';
import {
  getQuizzes,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  getMaterials,
  getAiQuizStatus,
  generateAiQuizDraft,
} from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

const emptyQuestion = () => ({
  prompt: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  explanation: '',
});

export default function InstructorQuizzesPage({ courses = [] }) {
  const [quizzes, setQuizzes] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Editing existing (draft or published) quiz state
  const [editingQuizId, setEditingQuizId] = useState(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('');
  const [topic, setTopic] = useState('');
  const [passingScore, setPassingScore] = useState(60);
  const [isPublished, setIsPublished] = useState(true);
  const [questions, setQuestions] = useState([emptyQuestion()]);

  // AI Draft Assistant state
  const [aiStatus, setAiStatus] = useState({
    configured: false,
    provider: null,
    model: null,
    loaded: false,
  });
  const [aiMaterialId, setAiMaterialId] = useState('');
  const [aiDifficulty, setAiDifficulty] = useState('Intermediate');
  const [aiCount, setAiCount] = useState(5);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState('');

  useEffect(() => {
    fetchQuizzes();
    getMaterials()
      .then((res) => {
        if (res?.success) setMaterials(res.data || []);
      })
      .catch(() => {});
    getAiQuizStatus()
      .then((res) => {
        if (res?.success) {
          setAiStatus({
            configured: Boolean(res.data?.configured),
            provider: res.data?.provider || null,
            model: res.data?.model || null,
            loaded: true,
          });
        }
      })
      .catch(() => {
        setAiStatus({ configured: false, provider: null, model: null, loaded: true });
      });
  }, []);

  useEffect(() => {
    if (courses.length > 0 && (!courseId || !courses.some((c) => String(c._id) === String(courseId)))) {
      setCourseId(courses[0]._id);
    }
  }, [courses, courseId]);

  const fetchQuizzes = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getQuizzes();
      if (res?.success) {
        setQuizzes(res.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load quizzes');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingQuizId(null);
    setTitle('');
    setDescription('');
    setTopic('');
    setPassingScore(60);
    setIsPublished(true);
    setAiNotice('');
    setQuestions([emptyQuestion()]);
  };

  const loadQuizIntoEditor = (quiz) => {
    setError('');
    setSuccessMsg('');
    setEditingQuizId(quiz._id);
    setTitle(quiz.title || '');
    setDescription(quiz.description || '');
    if (quiz.courseId) setCourseId(String(quiz.courseId));
    setTopic(quiz.topic || '');
    setPassingScore(quiz.passingScore ?? 60);
    setIsPublished(quiz.isPublished !== false);
    setQuestions(
      Array.isArray(quiz.questions) && quiz.questions.length > 0
        ? quiz.questions.map((q) => ({
            prompt: q.prompt || '',
            options: [
              q.options?.[0] || '',
              q.options?.[1] || '',
              q.options?.[2] || '',
              q.options?.[3] || '',
            ],
            correctOptionIndex: Number(q.correctOptionIndex) || 0,
            explanation: q.explanation || '',
          }))
        : [emptyQuestion()]
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuestionChange = (qIdx, field, value) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === qIdx ? { ...q, [field]: value } : q))
    );
  };

  const handleOptionChange = (qIdx, optIdx, value) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleAddQuestion = () => {
    setQuestions((prev) => [...prev, emptyQuestion()]);
  };

  const handleRemoveQuestion = (qIdx) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, idx) => idx !== qIdx));
  };

  const handleGenerateAiDraft = async () => {
    setError('');
    setSuccessMsg('');
    setAiNotice('');

    if (!courseId) {
      setError('Please select a Course before generating an AI draft quiz.');
      return;
    }
    if (!topic.trim() && !aiMaterialId) {
      setError('Enter a Topic Tag or select a Study Material before generating an AI draft quiz.');
      return;
    }

    try {
      setAiLoading(true);
      const res = await generateAiQuizDraft({
        courseId,
        topic: topic.trim(),
        difficulty: aiDifficulty,
        numQuestions: aiCount,
        materialId: aiMaterialId || undefined,
        title: title.trim() || undefined,
        passingScore: Number(passingScore) || 60,
      });

      if (res?.success && res.data) {
        const savedDraft = res.data;
        setQuizzes((prev) => [savedDraft, ...prev]);
        loadQuizIntoEditor(savedDraft);
        setAiNotice(
          `Saved "${savedDraft.title}" as a Draft (${(savedDraft.questions || []).length} questions). Review and edit any questions below, then save changes or publish when ready.`
        );
      } else {
        setError(res?.message || 'Unable to generate AI draft quiz.');
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'AI quiz generation failed. You can still author questions manually below.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const buildValidatedQuestions = () => {
    const validQuestions = questions.map((q) => {
      const keptEntries = q.options
        .map((opt, idx) => ({ text: opt.trim(), wasCorrect: idx === Number(q.correctOptionIndex) }))
        .filter((entry) => entry.text !== '');
      const remappedCorrectIdx = Math.max(
        0,
        keptEntries.findIndex((entry) => entry.wasCorrect)
      );
      return {
        ...q,
        options: keptEntries.map((entry) => entry.text),
        correctOptionIndex: remappedCorrectIdx,
      };
    });

    for (let i = 0; i < validQuestions.length; i++) {
      if (!validQuestions[i].prompt.trim() || validQuestions[i].options.length < 2) {
        setError(`Question ${i + 1} needs a prompt and at least 2 non-empty options.`);
        return null;
      }
    }

    return validQuestions;
  };

  const saveQuizSubmission = async (publishOverride = null) => {
    setError('');
    setSuccessMsg('');

    if (!title.trim() || !topic.trim() || !courseId) {
      setError('Quiz title, course, and topic tag are required.');
      return;
    }

    const validQuestions = buildValidatedQuestions();
    if (!validQuestions) return;

    const targetPublishState = publishOverride !== null ? publishOverride : isPublished;
    const selectedCourse = courses.find((c) => String(c._id) === String(courseId));

    try {
      setSubmitting(true);

      if (editingQuizId) {
        const res = await updateQuiz(editingQuizId, {
          title: title.trim(),
          description: description.trim(),
          topic: topic.trim(),
          passingScore: Number(passingScore) || 60,
          isPublished: targetPublishState,
          questions: validQuestions,
        });

        if (res?.success) {
          setSuccessMsg(
            targetPublishState
              ? `Quiz "${res.data.title}" updated and published to learners!`
              : `Draft quiz "${res.data.title}" updated.`
          );
          resetForm();
          await fetchQuizzes();
          setTimeout(() => setSuccessMsg(''), 5000);
        }
      } else {
        const res = await createQuiz({
          title: title.trim(),
          description: description.trim(),
          courseId,
          courseTitle: selectedCourse ? selectedCourse.title : 'Course Curriculum',
          topic: topic.trim(),
          passingScore: Number(passingScore) || 60,
          isPublished: targetPublishState,
          questions: validQuestions,
        });

        if (res?.success) {
          setSuccessMsg(
            targetPublishState
              ? `Quiz "${res.data.title}" published to enrolled learners!`
              : `Quiz "${res.data.title}" saved as a draft.`
          );
          resetForm();
          await fetchQuizzes();
          setTimeout(() => setSuccessMsg(''), 5000);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await saveQuizSubmission(null);
  };

  const handleTogglePublish = async (quiz) => {
    try {
      const res = await updateQuiz(quiz._id, { isPublished: !quiz.isPublished });
      if (res?.success) {
        setQuizzes((prev) =>
          prev.map((q) => (String(q._id) === String(quiz._id) ? res.data : q))
        );
        if (editingQuizId === quiz._id) {
          setIsPublished(res.data.isPublished !== false);
        }
        setSuccessMsg(
          res.data.isPublished
            ? `Quiz "${res.data.title}" is now published to enrolled learners.`
            : `Quiz "${res.data.title}" moved back to Drafts.`
        );
        setTimeout(() => setSuccessMsg(''), 4000);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to update publish status');
    }
  };

  const handleDeleteQuiz = async (id) => {
    try {
      const res = await deleteQuiz(id);
      if (res?.success) {
        setQuizzes((prev) => prev.filter((q) => String(q._id) !== String(id)));
        if (editingQuizId === id) resetForm();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete quiz');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Quiz Builder &amp; Gemini AI Draft Assistant
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Create topic-tagged MCQ assessments manually or generate editable draft quizzes with Gemini AI. Drafts are never automatically published until you review and publish them.
        </p>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{successMsg}</span>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={fetchQuizzes} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Quiz Authoring / Editing Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              {editingQuizId ? (
                <Edit2 className="w-4 h-4 text-indigo-600" />
              ) : (
                <Plus className="w-4 h-4 text-emerald-600" />
              )}
              <h2 className="text-sm font-bold text-slate-900">
                {editingQuizId ? 'Review & Edit Quiz' : 'Create Assessment'}
              </h2>
            </div>

            {editingQuizId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel Edit</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Course</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                disabled={Boolean(editingQuizId)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 disabled:opacity-60"
                required
              >
                {courses.length === 0 && <option value="">No assigned courses</option>}
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Topic Tag</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Distributed Consensus & CAP"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                required
              />
            </div>
          </div>

          {/* Gemini AI Draft Quiz Generator (shown when creating or regenerating) */}
          {!editingQuizId && (
            <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  Gemini AI Quiz Generator (Saves as Draft)
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-700">
                  {aiStatus.configured
                    ? `Ready (${aiStatus.provider}${aiStatus.model ? ` · ${aiStatus.model}` : ''})`
                    : aiStatus.loaded
                    ? 'Unavailable'
                    : 'Checking...'}
                </span>
              </div>

              {!aiStatus.configured ? (
                <div className="flex items-start gap-2 text-[11px] text-slate-600">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    AI quiz generation is unavailable because no AI API key (<code>GEMINI_API_KEY</code>) is configured on the server. Manual authoring below remains fully functional.
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] text-indigo-800">
                    Generate an MCQ quiz from your Course &amp; Topic Tag (or reference study material). It is saved automatically as an unpublished <strong>Draft</strong> for your review.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={aiDifficulty}
                      onChange={(e) => setAiDifficulty(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs"
                      aria-label="Difficulty"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Intermediate">Intermediate</option>
                      <option value="Advanced">Advanced</option>
                    </select>
                    <select
                      value={aiCount}
                      onChange={(e) => setAiCount(Number(e.target.value))}
                      className="px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs font-mono"
                      aria-label="Number of questions"
                    >
                      <option value={3}>3 Questions</option>
                      <option value={5}>5 Questions</option>
                      <option value={8}>8 Questions</option>
                      <option value={10}>10 Questions</option>
                    </select>
                    <select
                      value={aiMaterialId}
                      onChange={(e) => setAiMaterialId(e.target.value)}
                      className="px-2.5 py-1.5 bg-white border border-indigo-200 rounded-lg text-xs"
                      aria-label="Reference study material"
                    >
                      <option value="">Topic Only (Optional Material)</option>
                      {materials.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.title} ({m.topic})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateAiDraft}
                    disabled={aiLoading || courses.length === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{aiLoading ? 'Generating Draft Quiz...' : 'Generate Draft Quiz with Gemini'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {aiNotice && (
            <div className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg p-3">
              {aiNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-700 block mb-1">Quiz Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Module 1 Checkpoint Quiz"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                required
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Passing Score (%)</label>
              <input
                type="number"
                min="10"
                max="100"
                value={passingScore}
                onChange={(e) => setPassingScore(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Description (Optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief instructions for learners..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
            />
          </div>

          {/* Questions Builder */}
          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Questions ({questions.length})</span>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Question</span>
              </button>
            </div>

            {questions.map((q, qIdx) => (
              <div key={qIdx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-700">Question {qIdx + 1}</span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveQuestion(qIdx)}
                      className="text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={q.prompt}
                  onChange={(e) => handleQuestionChange(qIdx, 'prompt', e.target.value)}
                  placeholder="Enter question prompt..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-800"
                  required
                />

                <div className="space-y-2">
                  <span className="text-[11px] text-slate-500 block">
                    Options (select the radio button for the correct answer):
                  </span>
                  {q.options.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        checked={Number(q.correctOptionIndex) === optIdx}
                        onChange={() => handleQuestionChange(qIdx, 'correctOptionIndex', optIdx)}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => handleOptionChange(qIdx, optIdx, e.target.value)}
                        placeholder={`Option ${optIdx + 1}`}
                        className="flex-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-800"
                        required={optIdx < 2}
                      />
                    </div>
                  ))}
                </div>

                <input
                  type="text"
                  value={q.explanation}
                  onChange={(e) => handleQuestionChange(qIdx, 'explanation', e.target.value)}
                  placeholder="Explanation shown to learner after submission (optional)"
                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-600"
                />
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="rounded text-emerald-600"
            />
            <div>
              <span className="font-semibold text-slate-800 block">
                Publish Quiz to Enrolled Learners
              </span>
              <span className="text-[11px] text-slate-500">
                Uncheck to keep this quiz as an unpublished draft.
              </span>
            </div>
          </label>

          {editingQuizId ? (
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{submitting ? 'Saving...' : 'Save Changes'}</span>
              </button>
              {!isPublished && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => saveQuizSubmission(true)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Save &amp; Publish Quiz</span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="submit"
              disabled={submitting || courses.length === 0}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : isPublished
                ? 'Publish Quiz to Learners'
                : 'Save Quiz as Draft'}
            </button>
          )}
        </form>

        {/* Quizzes List */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-600" />
              Course Quizzes ({quizzes.length})
            </span>
          </div>

          {loading ? (
            <LoadingSpinner message="Loading quizzes..." />
          ) : quizzes.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <HelpCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">No quizzes created yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {quizzes.map((quiz) => (
                <div
                  key={quiz._id}
                  className={`bg-white rounded-xl border p-4 shadow-sm space-y-2 transition-colors ${
                    editingQuizId === quiz._id ? 'border-indigo-400 ring-2 ring-indigo-500/15' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[11px] font-mono font-semibold text-emerald-700">
                          Topic: {quiz.topic}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            quiz.isPublished !== false
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {quiz.isPublished !== false ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{quiz.title}</h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadQuizIntoEditor(quiz)}
                        className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg"
                        title="Review / Edit quiz questions"
                        aria-label={`Edit quiz: ${quiz.title}`}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(quiz)}
                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                        title={quiz.isPublished !== false ? 'Unpublish (make draft)' : 'Publish quiz'}
                      >
                        {quiz.isPublished !== false ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuiz(quiz._id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="Delete quiz"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {quiz.description && (
                    <p className="text-xs text-slate-500">{quiz.description}</p>
                  )}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3 h-3" />
                      {quiz.courseTitle}
                    </span>
                    <span>
                      {(quiz.questions || []).length} Qs &bull; Pass: {quiz.passingScore}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
