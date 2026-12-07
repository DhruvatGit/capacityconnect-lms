import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ClipboardCheck,
  Play,
  CheckCircle2,
  XCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Award,
  X,
} from 'lucide-react';
import { getQuizzes, getQuizAttempts, submitQuiz } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import { extractCourseIdentifier } from '../../utils/materials';

export default function LearnerQuizzesPage({ courses = [] }) {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [quizzes, setQuizzes] = useState([]);
  const [attemptsByQuiz, setAttemptsByQuiz] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Pre-select course from ?courseId= query param if present
  const [courseFilter, setCourseFilter] = useState(() => searchParams.get('courseId') || 'all');

  // Active quiz runner state
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState(null);

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const fetchQuizzes = async () => {
    try {
      setLoading(true);
      setError('');
      const [quizRes, attemptRes] = await Promise.all([
        getQuizzes({ role: 'learner' }),
        getQuizAttempts({ learnerId: user?.id }).catch(() => ({ success: false, data: [] })),
      ]);
      if (quizRes?.success) {
        setQuizzes(quizRes.data || []);
      }
      if (attemptRes?.success && Array.isArray(attemptRes.data)) {
        const map = {};
        attemptRes.data.forEach((a) => {
          const qid = String(a.quizId || '');
          if (qid && !map[qid]) {
            map[qid] = a;
          }
        });
        setAttemptsByQuiz(map);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load quizzes');
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = (quiz) => {
    setActiveQuiz(quiz);
    setSelectedAnswers({});
    setQuizResult(null);
    setError('');
  };

  const handleSelectOption = (qIdx, optIdx) => {
    setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
  };

  const handleSubmitQuiz = async (e) => {
    e.preventDefault();
    if (!activeQuiz) return;

    const answersArray = (activeQuiz.questions || []).map((_, idx) =>
      selectedAnswers[idx] !== undefined ? selectedAnswers[idx] : -1
    );

    try {
      setSubmitting(true);
      setError('');
      const res = await submitQuiz(activeQuiz._id, {
        answers: answersArray,
        learnerId: user?.id,
        learnerName: user?.name,
      });
      if (res?.success) {
        setQuizResult(res.data);
        setAttemptsByQuiz((prev) => ({
          ...prev,
          [String(activeQuiz._id)]: {
            quizId: activeQuiz._id,
            percentage: res.data.percentage,
            passed: res.data.passed,
            score: res.data.score,
            totalQuestions: res.data.totalQuestions,
          },
        }));
      } else {
        setError(res?.message || 'Failed to submit quiz');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const resolveCourseForQuiz = (quiz) => {
    const qCid = String(quiz.courseId || '').trim();
    const qTitle = (quiz.courseTitle || '').trim().toLowerCase();
    return courses.find(
      (c) =>
        (qCid && (String(c._id) === qCid || String(c.id) === qCid)) ||
        (qTitle && (c.title || '').trim().toLowerCase() === qTitle)
    );
  };

  const doesQuizMatchFilter = (quiz, filterId) => {
    if (filterId === 'all') return true;
    const matchedCourse = resolveCourseForQuiz(quiz);
    if (matchedCourse) {
      return String(matchedCourse._id) === String(filterId) || String(matchedCourse.id) === String(filterId);
    }
    return String(quiz.courseId) === String(filterId);
  };

  const filteredQuizzes = quizzes.filter((q) => doesQuizMatchFilter(q, courseFilter));

  const courseGroups = filteredQuizzes.reduce((acc, quiz) => {
    const matched = resolveCourseForQuiz(quiz);
    const groupId = matched ? extractCourseIdentifier(matched) : String(quiz.courseId || quiz.courseTitle || 'general');
    const groupTitle = matched?.title || quiz.courseTitle || 'General Assessments';
    if (!acc[groupId]) {
      acc[groupId] = { courseId: groupId, courseTitle: groupTitle, quizzes: [] };
    }
    acc[groupId].quizzes.push(quiz);
    return acc;
  }, {});
  const groupedList = Object.values(courseGroups);

  if (loading) {
    return <LoadingSpinner message="Loading available quizzes..." />;
  }

  return (
    <div className="space-y-6 animate-fadeIn max-w-5xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Quizzes & Practice Assessments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Take topic-tagged quizzes to test your understanding. Scores automatically update your Topic-Wise Analytics.
          </p>
        </div>

        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-700 shadow-sm self-start"
          aria-label="Filter quizzes by course"
        >
          <option value="all">All Courses ({quizzes.length})</option>
          {courses.map((c) => {
            const cid = extractCourseIdentifier(c);
            const count = quizzes.filter((q) => doesQuizMatchFilter(q, cid)).length;
            return (
              <option key={cid} value={cid}>
                {c.title} ({count})
              </option>
            );
          })}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchQuizzes} />}

      {/* Quiz Runner / Results View */}
      {activeQuiz ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span className="text-[11px] font-mono font-semibold text-indigo-600 block">
                {activeQuiz.courseTitle} &bull; Topic: {activeQuiz.topic}
              </span>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">{activeQuiz.title}</h2>
            </div>
            <button
              onClick={() => {
                setActiveQuiz(null);
                setQuizResult(null);
              }}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              title="Exit quiz"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {quizResult ? (
            <div className="space-y-6">
              {/* Score Summary Card */}
              <div
                className={`p-6 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  quizResult.passed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                      quizResult.passed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    <Award className="w-6 h-6" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                          quizResult.passed
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-rose-600 text-white border-rose-700'
                        }`}
                      >
                        {quizResult.passed ? 'Passed' : 'Failed'}
                      </span>
                      <span className="text-xs font-mono text-slate-600">
                        Pass threshold: {quizResult.passingScore}%
                      </span>
                    </div>
                    <h3 className="text-xl font-extrabold">
                      Score: {quizResult.percentage}% ({quizResult.score} / {quizResult.totalQuestions} Correct)
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                      <span className="text-emerald-700 font-semibold">
                        Correct: {quizResult.score}
                      </span>
                      <span className="text-rose-700 font-semibold">
                        Incorrect: {quizResult.incorrectCount ?? (quizResult.totalQuestions - quizResult.score)}
                      </span>
                      {quizResult.topicProgress && (
                        <span className="text-indigo-700 font-semibold">
                          Topic Mastery: {quizResult.topicProgress.masteryScore}% ({quizResult.topicProgress.status})
                        </span>
                      )}
                    </div>
                    <p className="text-xs">
                      {quizResult.passed
                        ? 'Your Topic-Wise Analytics accuracy and mastery score have been updated.'
                        : 'Review your answers and the correct solutions below, then retake or check Topic Analytics.'}
                    </p>
                  </div>
                </div>

                <Link
                  to="/learner/analytics"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm shrink-0 self-start sm:self-center"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>View Updated Topic Analytics</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Per-Question Review */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-900">Question-by-Question Review</h4>
                {(quizResult.results || []).map((r, idx) => {
                  const chosenText =
                    r.selectedOptionText ??
                    (Array.isArray(r.options) && r.selectedOptionIndex >= 0 ? r.options[r.selectedOptionIndex] : null);
                  const correctText =
                    r.correctOptionText ??
                    (Array.isArray(r.options) && r.correctOptionIndex >= 0 ? r.options[r.correctOptionIndex] : null);

                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border text-xs space-y-2.5 ${
                        r.isCorrect
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-rose-50/40 border-rose-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900 text-sm">
                          {idx + 1}. {r.prompt}
                        </span>
                        {r.isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold shrink-0">
                            <CheckCircle2 className="w-4 h-4" /> Correct
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-semibold shrink-0">
                            <XCircle className="w-4 h-4" /> Incorrect
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div
                          className={`p-2.5 rounded-lg border ${
                            r.isCorrect
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-rose-50 border-rose-200 text-rose-900'
                          }`}
                        >
                          <span className="text-[10px] font-mono uppercase tracking-wider font-bold block opacity-75">
                            Your Answer
                          </span>
                          <span className="font-semibold">{chosenText || 'Not answered'}</span>
                        </div>

                        <div className="p-2.5 rounded-lg border bg-emerald-50 border-emerald-200 text-emerald-900">
                          <span className="text-[10px] font-mono uppercase tracking-wider font-bold block opacity-75">
                            Correct Answer
                          </span>
                          <span className="font-semibold">{correctText || 'N/A'}</span>
                        </div>
                      </div>

                      {r.explanation && (
                        <p className="text-slate-600 bg-white/80 p-2.5 rounded-lg border border-slate-200/60">
                          <strong>Explanation:</strong> {r.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => startQuiz(activeQuiz)}
                  className="px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl"
                >
                  Retake Quiz
                </button>
                <button
                  onClick={() => {
                    setActiveQuiz(null);
                    setQuizResult(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Back to All Quizzes
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitQuiz} className="space-y-6">
              {(activeQuiz.questions || []).map((q, qIdx) => (
                <div key={q._id || qIdx} className="p-5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <p className="text-sm font-bold text-slate-900">
                    {qIdx + 1}. {q.prompt}
                  </p>
                  <div className="space-y-2">
                    {(q.options || []).map((opt, optIdx) => {
                      const isSelected = selectedAnswers[qIdx] === optIdx;
                      return (
                        <label
                          key={optIdx}
                          className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-xs transition-all ${
                            isSelected
                              ? 'bg-indigo-50 border-indigo-400 text-indigo-900 font-semibold'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${qIdx}`}
                            checked={isSelected}
                            onChange={() => handleSelectOption(qIdx, optIdx)}
                            className="text-indigo-600 focus:ring-indigo-500"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500 font-mono">
                  Answered {Object.keys(selectedAnswers).length} of {(activeQuiz.questions || []).length} questions
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Grading Answers...' : 'Submit Quiz for Grading'}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No quizzes available for this filter</p>
          <p className="text-xs text-slate-500 mt-1">
            No quizzes have been published for the selected course yet, or try clearing the course filter.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedList.map((group) => (
            <section key={group.courseId} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-indigo-600 shrink-0" />
                  <h2 className="text-base font-bold text-slate-900">{group.courseTitle}</h2>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-slate-100 text-slate-600">
                    {group.quizzes.length} {group.quizzes.length === 1 ? 'Quiz' : 'Quizzes'}
                  </span>
                </div>
                {group.courseId && group.courseId !== 'general' && (
                  <Link
                    to={`/learner/courses/${group.courseId}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Open Course Syllabus <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {group.quizzes.map((quiz) => {
                  const attempt = attemptsByQuiz[String(quiz._id)];
                  return (
                    <div
                      key={quiz._id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                            {quiz.topic}
                          </span>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                            <span>{(quiz.questions || []).length} Questions</span>
                            <span>&bull;</span>
                            <span>Pass: {quiz.passingScore || 70}%</span>
                          </div>
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{quiz.title}</h3>
                        {quiz.description && (
                          <p className="text-xs text-slate-500 leading-relaxed">{quiz.description}</p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        {attempt ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                              attempt.passed
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {attempt.passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            {attempt.passed ? 'Passed' : 'Attempted'} · {attempt.percentage}%
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-400">Not Attempted</span>
                        )}

                        <button
                          onClick={() => startQuiz(quiz)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{attempt ? 'Retake Quiz' : 'Start Quiz'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
