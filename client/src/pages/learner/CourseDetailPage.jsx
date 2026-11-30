import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  BookOpen,
  User,
  CheckCircle2,
  Circle,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Award,
} from 'lucide-react';
import { getCourseById } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function CourseDetailPage() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openModules, setOpenModules] = useState({});
  const [showAssessmentModal, setShowAssessmentModal] = useState(false);

  useEffect(() => {
    fetchCourse();
  }, [id]);

  const fetchCourse = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getCourseById(id);
      if (res.success && res.data) {
        setCourse(res.data);
        // Expand all modules by default
        const initialOpen = {};
        (res.data.modules || []).forEach((_, idx) => {
          initialOpen[idx] = true;
        });
        setOpenModules(initialOpen);
      } else {
        setError('Course not found');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load course details');
    } finally {
      setLoading(false);
    }
  };

  const toggleModule = (idx) => {
    setOpenModules((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  // Interactive lesson completion toggle (live demo feature)
  const toggleLessonCompletion = (moduleIdx, lessonIdx) => {
    if (!course) return;
    const updatedModules = [...course.modules];
    const targetLesson = updatedModules[moduleIdx].lessons[lessonIdx];
    targetLesson.isCompleted = !targetLesson.isCompleted;

    // Recalculate progress percentage
    let total = 0;
    let completed = 0;
    updatedModules.forEach((m) => {
      (m.lessons || []).forEach((l) => {
        total++;
        if (l.isCompleted) completed++;
      });
    });

    const newProgress = total > 0 ? Math.round((completed / total) * 100) : 0;

    setCourse((prev) => ({
      ...prev,
      progress: newProgress,
      modules: updatedModules,
    }));
  };

  if (loading) {
    return <LoadingSpinner message="Loading course curriculum from database..." />;
  }

  if (error || !course) {
    return (
      <div className="space-y-4">
        <Link
          to="/learner/courses"
          className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Catalog</span>
        </Link>
        <ErrorBanner message={error || 'Course not found'} onRetry={fetchCourse} />
      </div>
    );
  }

  const {
    title,
    description,
    category,
    instructor,
    level,
    duration,
    progress = 0,
    modules = [],
    thumbnailUrl,
  } = course;

  const totalLessons = modules.reduce(
    (acc, m) => acc + (m.lessons ? m.lessons.length : 0),
    0
  );
  const completedLessons = modules.reduce(
    (acc, m) =>
      acc + (m.lessons ? m.lessons.filter((l) => l.isCompleted).length : 0),
    0
  );

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-12">
      {/* Back Link */}
      <Link
        to="/learner/courses"
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Course Catalog</span>
      </Link>

      {/* Hero Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-2.5 py-0.5 text-xs font-semibold bg-indigo-50 text-indigo-700 rounded-full border border-indigo-100">
                {category}
              </span>
              <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">
                {level} Level
              </span>
              <span className="px-2.5 py-0.5 text-xs font-mono font-medium text-slate-500">
                {duration}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-3">
              {title}
            </h1>

            <p className="text-slate-600 text-sm leading-relaxed mb-6">
              {description}
            </p>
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

            <button
              onClick={() => setShowAssessmentModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-indigo-600/30 transition-all"
            >
              <Award className="w-4 h-4" />
              <span>Take Topic Quiz</span>
            </button>
          </div>
        </div>

        {/* Hero Sidebar / Progress Preview */}
        <div className="bg-slate-50 p-6 sm:p-8 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              Your Course Progress
            </h3>

            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Completed Lessons</span>
                <span className="font-mono font-bold text-slate-800">
                  {completedLessons} / {totalLessons}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-right text-[11px] font-mono text-emerald-600 font-semibold">
                {progress}% Syllabus Complete
              </p>
            </div>

            <div className="space-y-2 text-xs text-slate-600 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <span>Modules Included:</span>
                <span className="font-semibold text-slate-900">{modules.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Total Study Units:</span>
                <span className="font-semibold text-slate-900">{totalLessons} lessons</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Assessment Status:</span>
                <span className="font-semibold text-emerald-600">MCQ Ready</span>
              </div>
            </div>
          </div>

          <div className="mt-6 p-3 rounded-lg bg-indigo-50/70 border border-indigo-100 text-[11px] text-indigo-900 leading-relaxed">
            <span className="font-semibold block mb-0.5">Prototype Note:</span>
            Course syllabus and modules are loaded live from MongoDB Atlas. Lesson checkoffs recalculate progress in this view (backend persistent enrollment tracking is scheduled for Milestone 3).
          </div>
        </div>
      </div>

      {/* Course Curriculum Modules & Lessons */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Course Syllabus & Modules
            </h2>
            <p className="text-xs text-slate-500">
              Expand sections to inspect individual learning items and associated topic tags.
            </p>
          </div>
        </div>

        {modules.length === 0 ? (
          <div className="p-8 text-center bg-white border border-slate-200 rounded-xl text-slate-500 text-xs">
            No modules have been configured for this course yet.
          </div>
        ) : (
          <div className="space-y-3">
            {modules.map((module, mIdx) => {
              const isOpen = openModules[mIdx] !== false;
              const moduleLessons = module.lessons || [];
              const moduleCompleted = moduleLessons.filter((l) => l.isCompleted).length;

              return (
                <div
                  key={module._id || mIdx}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  {/* Module Accordion Header */}
                  <button
                    onClick={() => toggleModule(mIdx)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      )}
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {module.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {moduleLessons.length} lessons • {moduleCompleted} completed
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-mono font-medium text-slate-400">
                      {moduleCompleted}/{moduleLessons.length}
                    </span>
                  </button>

                  {/* Lessons List */}
                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 divide-y divide-slate-100">
                      {moduleLessons.map((lesson, lIdx) => (
                        <div
                          key={lesson._id || lIdx}
                          className="py-3 flex items-center justify-between gap-4 group"
                        >
                          <div className="flex items-center gap-3 flex-1">
                            <button
                              onClick={() => toggleLessonCompletion(mIdx, lIdx)}
                              className="text-slate-400 hover:text-emerald-600 transition-colors shrink-0"
                              title="Toggle lesson completion"
                            >
                              {lesson.isCompleted ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                              ) : (
                                <Circle className="w-5 h-5 text-slate-300 group-hover:text-slate-400" />
                              )}
                            </button>

                            <div className="flex-1">
                              <span
                                className={`text-xs font-medium ${
                                  lesson.isCompleted
                                    ? 'text-slate-400 line-through'
                                    : 'text-slate-800'
                                }`}
                              >
                                {lesson.title}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-slate-100 text-slate-600">
                              {lesson.topic || 'General'}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {lesson.duration || '15 mins'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Assessment Modal (Preview) */}
      {showAssessmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3 text-indigo-600">
              <Award className="w-8 h-8 p-1.5 bg-indigo-50 rounded-xl" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Topic Assessment Engine
                </h3>
                <p className="text-xs text-slate-500">Capacity Connect MCQ Evaluator</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              In Capacity Connect, assessments are scored entirely on the backend to prevent answer leakage. Each question is tagged by topic to build your mastery profile.
            </p>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between text-slate-600">
                <span>Quiz Title:</span>
                <span className="font-semibold text-slate-900">End of Module 1 Review</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Passing Grade:</span>
                <span className="font-semibold text-slate-900">70%</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Topic Tagged:</span>
                <span className="font-semibold text-indigo-600">Networking & Architecture</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setShowAssessmentModal(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

