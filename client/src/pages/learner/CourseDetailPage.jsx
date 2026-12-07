import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronRight,
  Award,
  FileText,
  Video,
  ExternalLink,
  ClipboardCheck,
  Play,
  X,
  BarChart3,
  ArrowRight,
  Download,
  FileCheck,
  BookOpen,
  Clock,
} from 'lucide-react';
import {
  getCourseById,
  getMaterials,
  getQuizzes,
  submitQuiz,
  toggleLessonCompletion as apiToggleLessonCompletion,
  downloadMaterialFile,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import {
  doesMaterialMatchCourse,
  extractCourseIdentifier,
  getSafeResourceUrl,
} from '../../utils/materials';

// ─── Material type badge ──────────────────────────────────────────────────────
const MAT_META = {
  lecture_notes: { label: 'Lecture Notes', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  video:         { label: 'Video', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  slides:        { label: 'Slides', color: 'bg-violet-50 text-violet-700 border-violet-200' },
  reading:       { label: 'Reading', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  reference_link:{ label: 'Reference', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  pdf:           { label: 'PDF Document', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  document:      { label: 'Document', color: 'bg-amber-50 text-amber-700 border-amber-200' },
};

function getEmbedVideoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      return `https://www.youtube.com/embed/${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be' && u.pathname.length > 1) {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    }
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    return '';
  }
  return '';
}

function MaterialTypeBadge({ type }) {
  const m = MAT_META[type] || MAT_META.lecture_notes;
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${m.color}`}>{m.label}</span>
  );
}

function getMaterialUrl(mat) {
  if (!mat) return '';
  const candidates = [mat.resourceUrl, mat.url, mat.link, mat.fileUrl, mat.filePath];
  for (const candidate of candidates) {
    const safe = getSafeResourceUrl(candidate);
    if (safe) return safe;
  }
  return '';
}

function getMaterialContent(mat) {
  if (!mat) return '';
  return mat.content || mat.description || mat.summary || mat.notes || '';
}

// ─── Study Material Reader Modal ──────────────────────────────────────────────
function StudyMaterialModal({ material, onClose }) {
  useEffect(() => {
    if (!material) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [material, onClose]);

  if (!material) return null;

  const safeUrl = getMaterialUrl(material);
  const notes = getMaterialContent(material);
  const durationLabel =
    material.duration || (material.durationMinutes ? `${material.durationMinutes} mins` : '');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-material-modal-title"
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <MaterialTypeBadge type={material.type} />
              {material.topic && (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-600">
                  {material.topic}
                </span>
              )}
              {durationLabel && (
                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-400">
                  <Clock className="w-3 h-3" /> {durationLabel}
                </span>
              )}
            </div>
            <h3 id="study-material-modal-title" className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
              {material.title}
            </h3>
            {material.createdBy && (
              <p className="text-[11px] text-slate-500">Published by {material.createdBy}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors shrink-0"
            aria-label="Close study material"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <div className="flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              <span className="text-[11px] font-mono font-bold text-indigo-700 uppercase tracking-wider">
                Study Notes &amp; Content
              </span>
            </div>
            {notes ? (
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{notes}</p>
            ) : (
              <p className="text-xs text-slate-500 italic">
                No additional study notes provided for this material.
              </p>
            )}
          </div>

          {material.hasFile && material.fileName && (
            <div className="flex items-center justify-between gap-3 p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl">
              <div className="flex items-center gap-2 min-w-0 text-xs text-slate-700 font-mono">
                <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="truncate">{material.fileName}</span>
              </div>
              <button
                type="button"
                onClick={() => downloadMaterialFile(material._id, material.fileName || 'study-material')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5" /> Download File
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {safeUrl && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open External Resource
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors ml-auto"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Inline Quiz Runner ───────────────────────────────────────────────────────
function InlineQuizRunner({ quiz, onClose }) {
  const { user } = useAuth();
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const answersArray = (quiz.questions || []).map((_, idx) =>
      answers[idx] !== undefined ? answers[idx] : -1
    );
    setSubmitting(true);
    setErr('');
    try {
      const res = await submitQuiz(quiz._id, {
        answers: answersArray,
        learnerId: user?.id,
        learnerName: user?.name,
      });
      if (res?.success) setResult(res.data);
      else setErr(res?.message || 'Failed to submit quiz');
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Failed to submit quiz');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-indigo-200 shadow-sm p-5 space-y-5 mt-3">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <span className="text-[11px] font-mono text-indigo-600 block">Topic Quiz · {quiz.topic}</span>
          <h4 className="text-sm font-bold text-slate-900 mt-0.5">{quiz.title}</h4>
        </div>
        <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100">
          <X className="w-4 h-4" />
        </button>
      </div>

      {result ? (
        <div className="space-y-4">
          {/* Score summary */}
          <div className={`p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${result.passed ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${result.passed ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-rose-600 text-white border-rose-700'}`}>
                  {result.passed ? 'Passed' : 'Failed'}
                </span>
                <span className="text-xs font-mono text-slate-600">Pass: {result.passingScore}%</span>
              </div>
              <h3 className="text-xl font-extrabold">Score: {result.percentage}% ({result.score}/{result.totalQuestions} Correct)</h3>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                <span className="text-emerald-700 font-semibold">Correct: {result.score}</span>
                <span className="text-rose-700 font-semibold">Incorrect: {result.incorrectCount ?? (result.totalQuestions - result.score)}</span>
                {result.topicProgress && (
                  <span className="text-indigo-700 font-semibold">Mastery: {result.topicProgress.masteryScore}% ({result.topicProgress.status})</span>
                )}
              </div>
            </div>
            <Link to="/learner/analytics"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm shrink-0 self-start sm:self-center">
              <BarChart3 className="w-4 h-4" /> View Analytics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Per-question review */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-900">Question-by-Question Review</h4>
            {(result.results || []).map((r, idx) => {
              const chosenText = r.selectedOptionText ?? (Array.isArray(r.options) && r.selectedOptionIndex >= 0 ? r.options[r.selectedOptionIndex] : null);
              const correctText = r.correctOptionText ?? (Array.isArray(r.options) && r.correctOptionIndex >= 0 ? r.options[r.correctOptionIndex] : null);
              return (
                <div key={idx} className={`p-4 rounded-xl border text-xs space-y-2.5 ${r.isCorrect ? 'bg-emerald-50/40 border-emerald-200' : 'bg-rose-50/40 border-rose-200'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">{idx + 1}. {r.prompt}</span>
                    {r.isCorrect
                      ? <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold shrink-0"><CheckCircle2 className="w-4 h-4" /> Correct</span>
                      : <span className="inline-flex items-center gap-1 text-rose-700 font-semibold shrink-0"><X className="w-4 h-4" /> Incorrect</span>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className={`p-2.5 rounded-lg border ${r.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                      <span className="text-[10px] font-mono uppercase font-bold opacity-75 block">Your Answer</span>
                      <span className="font-semibold">{chosenText || 'Not answered'}</span>
                    </div>
                    <div className="p-2.5 rounded-lg border bg-emerald-50 border-emerald-200 text-emerald-900">
                      <span className="text-[10px] font-mono uppercase font-bold opacity-75 block">Correct Answer</span>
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

          <div className="flex gap-3">
            <button onClick={() => { setResult(null); setAnswers({}); }}
              className="px-4 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-xl">
              Retake Quiz
            </button>
            <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl">
              Close
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {err && <p className="text-xs text-red-600 font-semibold">{err}</p>}
          {(quiz.questions || []).map((q, qIdx) => (
            <div key={q._id || qIdx} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <p className="text-sm font-bold text-slate-900">{qIdx + 1}. {q.prompt}</p>
              <div className="space-y-2">
                {(q.options || []).map((opt, optIdx) => {
                  const sel = answers[qIdx] === optIdx;
                  return (
                    <label key={optIdx}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-xs transition-all ${sel ? 'bg-indigo-50 border-indigo-400 text-indigo-900 font-semibold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                      <input type="radio" name={`q-${qIdx}`} checked={sel} onChange={() => setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))} className="text-indigo-600" />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500 font-mono">
              Answered {Object.keys(answers).length} of {(quiz.questions || []).length} questions
            </span>
            <button type="submit" disabled={submitting}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-sm disabled:opacity-50">
              {submitting ? 'Grading...' : 'Submit Quiz'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function CourseDetailPage() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openModules, setOpenModules] = useState({});
  const [courseMaterials, setCourseMaterials] = useState([]);
  const [allQuizzes, setAllQuizzes] = useState([]);
  const [activeQuizForLesson, setActiveQuizForLesson] = useState(null); // { mIdx, lIdx }
  const [activeVideoKey, setActiveVideoKey] = useState(null);
  const [togglingLessonId, setTogglingLessonId] = useState(null);
  const [selectedStudyMaterial, setSelectedStudyMaterial] = useState(null);

  useEffect(() => { fetchCourse(); }, [id]);

  const fetchCourse = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getCourseById(id);
      if (res.success && res.data) {
        setCourse(res.data);
        const initialOpen = {};
        (res.data.modules || []).forEach((_, idx) => { initialOpen[idx] = true; });
        setOpenModules(initialOpen);
      } else {
        setError('Course not found');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load course');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!course) return;
    getQuizzes({ role: 'learner' })
      .then((r) => { if (r?.success) setAllQuizzes(r.data || []); })
      .catch(() => {});
    getMaterials()
      .then((r) => {
        if (r?.success && Array.isArray(r.data)) {
          setCourseMaterials(r.data.filter((m) => doesMaterialMatchCourse(m, course, id)));
        }
      })
      .catch(() => {});
  }, [course, id]);

  const toggleModule = (idx) => setOpenModules((prev) => ({ ...prev, [idx]: !prev[idx] }));

  const toggleLessonCompletion = async (moduleIdx, lessonIdx) => {
    if (!course) return;
    const targetLesson = course.modules?.[moduleIdx]?.lessons?.[lessonIdx];
    if (!targetLesson?._id) return;

    try {
      setTogglingLessonId(String(targetLesson._id));
      const res = await apiToggleLessonCompletion(course._id || id, targetLesson._id);
      if (res?.success && res.data) {
        const completedSet = new Set((res.data.completedLessons || []).map(String));
        const updatedModules = course.modules.map((m) => ({
          ...m,
          lessons: (m.lessons || []).map((l) => ({
            ...l,
            isCompleted: completedSet.has(String(l._id)),
          })),
        }));
        setCourse((prev) => ({
          ...prev,
          progress: res.data.progressPercentage,
          modules: updatedModules,
        }));
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to update lesson completion');
    } finally {
      setTogglingLessonId(null);
    }
  };

  if (loading) return <LoadingSpinner message="Loading course details..." />;
  if (error || !course) {
    return (
      <div className="space-y-4">
        <Link to="/learner/courses" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Course Catalog
        </Link>
        <ErrorBanner message={error || 'Course not found'} onRetry={fetchCourse} />
      </div>
    );
  }

  const { title, description, category, instructor, level, duration, progress = 0, modules = [] } = course;
  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons ? m.lessons.length : 0), 0);
  const completedLessons = modules.reduce((acc, m) => acc + (m.lessons ? m.lessons.filter((l) => l.isCompleted).length : 0), 0);
  const courseIdentifier = extractCourseIdentifier(course) || id;

  // Helper: find a quiz for a lesson (by quizId first, then case-insensitive topic match)
  const findQuizForLesson = (lesson) => {
    if (!lesson) return null;
    if (lesson.quizId) {
      const byId = allQuizzes.find((q) => String(q._id) === String(lesson.quizId));
      if (byId) return byId;
    }
    const lessonTopic = (lesson.topic || '').trim().toLowerCase();
    if (lessonTopic) {
      const courseMatch = allQuizzes.find(
        (q) =>
          (q.topic || '').trim().toLowerCase() === lessonTopic &&
          (!q.courseId || String(q.courseId) === String(courseIdentifier))
      );
      if (courseMatch) return courseMatch;
      return allQuizzes.find((q) => (q.topic || '').trim().toLowerCase() === lessonTopic) || null;
    }
    return null;
  };

  // Helper: find study materials published for this lesson's topic
  const findMaterialsForLesson = (lesson) => {
    if (!lesson || courseMaterials.length === 0) return [];
    const t = (lesson.topic || '').trim().toLowerCase();
    const lt = (lesson.title || '').trim().toLowerCase();
    return courseMaterials.filter((m) => {
      const mt = (m.topic || '').trim().toLowerCase();
      return mt && (mt === t || mt === lt);
    });
  };

  const matchedMaterialIds = new Set(
    modules.flatMap((m) =>
      (m.lessons || []).flatMap((l) => findMaterialsForLesson(l).map((mat) => String(mat._id || mat.title)))
    )
  );
  const additionalCourseMaterials = courseMaterials.filter(
    (mat) => !matchedMaterialIds.has(String(mat._id || mat.title))
  );

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-12">
      {/* Back Link */}
      <Link to="/learner/courses" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Course Catalog
      </Link>

      {/* Hero Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-2.5 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-full border border-indigo-100">{category}</span>
              <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">{level} Level</span>
              <span className="px-2.5 py-0.5 text-xs font-mono font-medium text-slate-500">{duration}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-3">{title}</h1>
            <p className="text-slate-600 text-sm leading-relaxed mb-6">{description}</p>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-indigo-600 text-white font-semibold text-xs flex items-center justify-center">
                {instructor ? instructor.charAt(0) : 'I'}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">{instructor}</p>
                <p className="text-[11px] text-slate-500">Lead Faculty Instructor</p>
              </div>
            </div>
            <Link to={`/learner/quizzes?courseId=${courseIdentifier}`}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-indigo-600/30 transition-all">
              <Award className="w-4 h-4" /> All Course Quizzes
            </Link>
          </div>
        </div>

        {/* Progress Sidebar */}
        <div className="bg-slate-50 p-6 sm:p-8 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-4">Your Course Progress</h3>
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Completed Lessons</span>
                <span className="font-mono font-bold text-slate-800">{completedLessons} / {totalLessons}</span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-right text-[11px] font-mono text-emerald-600 font-semibold">{progress}% Complete</p>
            </div>

            <div className="space-y-2 text-xs text-slate-600 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span>Modules:</span>
                <span className="font-semibold text-slate-900">{modules.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Total Lessons:</span>
                <span className="font-semibold text-slate-900">{totalLessons}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Videos Available:</span>
                <span className="font-semibold text-sky-700">
                  {modules.reduce((a, m) => a + (m.lessons || []).filter((l) => l.videoUrl).length, 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Topic Quizzes:</span>
                <span className="font-semibold text-indigo-700">
                  {modules.reduce((a, m) => a + (m.lessons || []).filter((l) => findQuizForLesson(l)).length, 0)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Course Curriculum — topic-bundled */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Course Syllabus & Topics</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Each topic includes its video lecture, notes, and an inline quiz — all in one place.
          </p>
        </div>

        {modules.length === 0 ? (
          <div className="p-8 text-center bg-white border border-slate-200 rounded-xl text-slate-500 text-xs">
            No modules configured for this course yet.
          </div>
        ) : (
          <div className="space-y-3">
            {modules.map((module, mIdx) => {
              const isOpen = openModules[mIdx] !== false;
              const moduleLessons = module.lessons || [];
              const moduleCompleted = moduleLessons.filter((l) => l.isCompleted).length;

              return (
                <div key={module._id || mIdx} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  {/* Module accordion header */}
                  <button
                    onClick={() => toggleModule(mIdx)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{module.title}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {moduleLessons.length} topics · {moduleCompleted} completed
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-medium text-slate-400">{moduleCompleted}/{moduleLessons.length}</span>
                  </button>

                  {isOpen && (
                    <div className="divide-y divide-slate-100">
                      {moduleLessons.map((lesson, lIdx) => {
                        const quiz = findQuizForLesson(lesson);
                        const topicMaterials = findMaterialsForLesson(lesson);
                        const isActiveQuiz = activeQuizForLesson?.mIdx === mIdx && activeQuizForLesson?.lIdx === lIdx;
                        const safeLessonVideoUrl = getSafeResourceUrl(lesson.videoUrl);
                        const safeLessonResourceUrl = getSafeResourceUrl(lesson.resourceUrl);

                        return (
                          <div key={lesson._id || lIdx} className="px-5 py-4 space-y-3">
                            {/* Lesson title row */}
                            <div className="flex items-center justify-between gap-4 group">
                              <div className="flex items-center gap-3 flex-1">
                                <button
                                  onClick={() => toggleLessonCompletion(mIdx, lIdx)}
                                  disabled={togglingLessonId === String(lesson._id)}
                                  className="text-slate-400 hover:text-emerald-600 transition-colors shrink-0 disabled:opacity-50"
                                  title="Mark lesson completed"
                                  aria-label={`Toggle completion for ${lesson.title}`}
                                >
                                  {lesson.isCompleted
                                    ? <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                    : <Circle className="w-5 h-5 text-slate-300 group-hover:text-slate-400" />}
                                </button>
                                <div className="flex-1 min-w-0">
                                  <span className={`text-xs font-bold block ${lesson.isCompleted ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                                    {lesson.title}
                                  </span>
                                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                    {lesson.topic && (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-600">{lesson.topic}</span>
                                    )}
                                    <span className="text-[11px] font-mono text-slate-400">{lesson.duration || '15 mins'}</span>
                                    {lesson.materialType && <MaterialTypeBadge type={lesson.materialType} />}
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Bundled content row: video + notes/materials + quiz */}
                            {(safeLessonVideoUrl || lesson.content || safeLessonResourceUrl || topicMaterials.length > 0 || quiz) && (
                              <div className="ml-8 space-y-2">
                                {/* Video lecture player & link */}
                                {safeLessonVideoUrl && (() => {
                                  const embedUrl = getEmbedVideoUrl(safeLessonVideoUrl);
                                  const videoKey = `${mIdx}-${lIdx}`;
                                  const isWatching = activeVideoKey === videoKey;
                                  return (
                                    <div className="space-y-2">
                                      <div className="flex flex-wrap items-center gap-2">
                                        {embedUrl && (
                                          <button
                                            type="button"
                                            onClick={() => setActiveVideoKey(isWatching ? null : videoKey)}
                                            className="inline-flex items-center gap-2 px-3 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-lg transition-colors"
                                          >
                                            <Play className="w-3.5 h-3.5 shrink-0" />
                                            <span>{isWatching ? 'Hide Video Player' : `Watch: ${lesson.videoTitle || 'Video Lecture'}`}</span>
                                          </button>
                                        )}
                                        <a href={safeLessonVideoUrl} target="_blank" rel="noopener noreferrer"
                                          className="inline-flex items-center gap-2 px-3 py-2 bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold rounded-lg hover:bg-sky-100 transition-colors group/vid">
                                          <Video className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                          <span className="truncate max-w-xs">{lesson.videoTitle || 'Open Video Lecture'}</span>
                                          {lesson.duration && (
                                            <span className="text-[10px] font-mono text-sky-600">({lesson.duration})</span>
                                          )}
                                          <ExternalLink className="w-3 h-3 text-sky-400" />
                                        </a>
                                      </div>
                                      {embedUrl && isWatching && (
                                        <div className="aspect-video w-full max-w-2xl rounded-xl overflow-hidden border border-slate-200 bg-slate-950 shadow-sm">
                                          <iframe
                                            src={embedUrl}
                                            title={lesson.videoTitle || lesson.title}
                                            className="w-full h-full"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                          />
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}

                                {/* Inline topic notes / resource */}
                                {(lesson.content || safeLessonResourceUrl) && (
                                  <div className="p-3 bg-indigo-50/60 border border-indigo-100 rounded-lg">
                                    <div className="flex items-center gap-1.5 mb-1">
                                      <FileText className="w-3 h-3 text-indigo-500" />
                                      <span className="text-[10px] font-mono font-bold text-indigo-700 uppercase tracking-wider">Topic Notes</span>
                                    </div>
                                    {lesson.content && (
                                      <p className="text-xs text-slate-700 leading-relaxed">{lesson.content}</p>
                                    )}
                                    {safeLessonResourceUrl && (
                                      <a href={safeLessonResourceUrl} target="_blank" rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 mt-2 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900">
                                        <ExternalLink className="w-3 h-3" /> Open Resource
                                      </a>
                                    )}
                                  </div>
                                )}

                                {/* Published study materials matching this topic */}
                                {topicMaterials.map((mat, matIdx) => {
                                  const safeMatUrl = getSafeResourceUrl(mat.resourceUrl);
                                  return (
                                    <div key={mat._id || matIdx} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                          <MaterialTypeBadge type={mat.type} />
                                          <span className="text-xs font-bold text-slate-900">{mat.title}</span>
                                        </div>
                                        {mat.duration && (
                                          <span className="text-[10px] font-mono text-slate-400">{mat.duration}</span>
                                        )}
                                      </div>
                                      {mat.content && (
                                        <p className="text-xs text-slate-600 leading-relaxed">{mat.content}</p>
                                      )}
                                      <div className="flex flex-wrap items-center gap-3">
                                        {mat.hasFile && (
                                          <button
                                            type="button"
                                            onClick={() => downloadMaterialFile(mat._id, mat.fileName || 'study-material')}
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900"
                                          >
                                            <Download className="w-3 h-3" /> Download {mat.fileName || 'File'}
                                          </button>
                                        )}
                                        {safeMatUrl && (
                                          <a href={safeMatUrl} target="_blank" rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-900">
                                            <ExternalLink className="w-3 h-3" /> Open Study Material
                                          </a>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}

                                {/* Quiz button / inline quiz runner */}
                                {quiz && !isActiveQuiz && (
                                  <button
                                    onClick={() => setActiveQuizForLesson({ mIdx, lIdx })}
                                    className="inline-flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-lg hover:bg-emerald-100 transition-colors"
                                  >
                                    <Play className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    Take Topic Quiz · {quiz.title} ({(quiz.questions || []).length} Qs · Pass {quiz.passingScore || 70}%)
                                  </button>
                                )}
                                {quiz && isActiveQuiz && (
                                  <InlineQuizRunner
                                    quiz={quiz}
                                    onClose={() => setActiveQuizForLesson(null)}
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {additionalCourseMaterials.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">Additional Course Study Materials</h2>
            <p className="text-xs text-slate-500 mt-0.5">General study resources published for this course.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {additionalCourseMaterials.map((mat, idx) => {
              const safeMatUrl = getMaterialUrl(mat);
              const matNotes = getMaterialContent(mat);
              const handleCardOpen = () => {
                if (safeMatUrl) {
                  window.open(safeMatUrl, '_blank', 'noopener,noreferrer');
                  return;
                }
                setSelectedStudyMaterial(mat);
              };

              return (
                <div
                  key={mat._id || idx}
                  onClick={handleCardOpen}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 cursor-pointer hover:border-indigo-300 hover:shadow-sm transition-all"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MaterialTypeBadge type={mat.type} />
                      {mat.topic && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-600">{mat.topic}</span>
                      )}
                    </div>
                    {mat.duration && <span className="text-[10px] font-mono text-slate-400">{mat.duration}</span>}
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{mat.title}</h3>
                  {matNotes && <p className="text-xs text-slate-600 leading-relaxed">{matNotes}</p>}
                  <div className="flex flex-wrap items-center gap-3">
                    {mat.hasFile && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadMaterialFile(mat._id, mat.fileName || 'study-material');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                      >
                        <Download className="w-3.5 h-3.5" /> Download {mat.fileName || 'File'}
                      </button>
                    )}
                    {safeMatUrl ? (
                      <a
                        href={safeMatUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Open Study Material
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudyMaterial(mat);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
                      >
                        <BookOpen className="w-3.5 h-3.5" /> Open Study Material
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <StudyMaterialModal
        material={selectedStudyMaterial}
        onClose={() => setSelectedStudyMaterial(null)}
      />
    </div>
  );
}
