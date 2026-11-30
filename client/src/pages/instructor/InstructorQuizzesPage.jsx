import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  Plus,
  Trash2,
  CheckCircle2,
  HelpCircle,
  BookOpen,
} from 'lucide-react';
import { getQuizzes, createQuiz, deleteQuiz } from '../../services/api';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('demo-course-1');
  const [topic, setTopic] = useState('');
  const [passingScore, setPassingScore] = useState(60);
  const [questions, setQuestions] = useState([emptyQuestion()]);

  useEffect(() => {
    fetchQuizzes();
  }, []);

  useEffect(() => {
    if (courses.length > 0 && (!courseId || courseId === 'demo-course-1')) {
      setCourseId(courses[0]._id);
    }
  }, [courses]);

  const fetchQuizzes = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getQuizzes({ role: 'instructor' });
      if (res?.success) {
        setQuizzes(res.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load quizzes');
    } finally {
      setLoading(false);
    }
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!title.trim() || !topic.trim() || !courseId) {
      setError('Quiz title, course, and topic tag are required.');
      return;
    }

    const validQuestions = questions.map((q) => {
      const keptEntries = q.options
        .map((opt, idx) => ({ text: opt.trim(), wasCorrect: idx === q.correctOptionIndex }))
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
        return;
      }
    }

    const selectedCourse = courses.find((c) => String(c._id) === String(courseId));

    try {
      setSubmitting(true);
      const res = await createQuiz({
        title: title.trim(),
        description: description.trim(),
        courseId,
        courseTitle: selectedCourse ? selectedCourse.title : 'Course Curriculum',
        topic: topic.trim(),
        passingScore: Number(passingScore) || 60,
        questions: validQuestions,
      });

      if (res?.success) {
        setSuccessMsg(`Quiz "${res.data.title}" published! Learners can now take it in the Learner Portal.`);
        setTitle('');
        setDescription('');
        setTopic('');
        setQuestions([emptyQuestion()]);
        await fetchQuizzes();
        setTimeout(() => setSuccessMsg(''), 5000);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to create quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteQuiz = async (id) => {
    try {
      const res = await deleteQuiz(id);
      if (res?.success) {
        setQuizzes((prev) => prev.filter((q) => String(q._id) !== String(id)));
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete quiz');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Quiz Builder (Instructor)
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Create topic-tagged MCQ assessments. Learner submissions are graded on the backend and automatically update Topic-Wise Analytics.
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
        {/* Quiz Authoring Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5 text-xs"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Plus className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Create New Quiz</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Course</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                required
              >
                {courses.length === 0 && <option value="demo-course-1">Full-Stack Web Architecture</option>}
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
                        checked={q.correctOptionIndex === optIdx}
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

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50"
          >
            {submitting ? 'Publishing Quiz...' : 'Publish Quiz to Learners'}
          </button>
        </form>

        {/* Published Quizzes List */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-emerald-600" />
              Published Quizzes ({quizzes.length})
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
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono font-semibold text-emerald-700 block">
                        Topic: {quiz.topic}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{quiz.title}</h3>
                    </div>
                    <button
                      onClick={() => handleDeleteQuiz(quiz._id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                      title="Delete quiz"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
