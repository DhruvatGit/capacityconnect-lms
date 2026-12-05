import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  ClipboardCheck,
  Users,
  Plus,
  ArrowRight,
  Briefcase,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import { getMaterials, getQuizzes, getInstructorAnalytics } from '../../services/api';
import CourseCard from '../../components/course/CourseCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function InstructorDashboardPage({
  courses,
  loading,
  error,
  onRetry,
  onOpenCreateModal,
  onDeleteCourse,
  onEditCourse,
}) {
  const [materialsList, setMaterialsList] = useState([]);
  const [quizzesList, setQuizzesList] = useState([]);
  const [cohortData, setCohortData] = useState(null);

  useEffect(() => {
    Promise.allSettled([
      getMaterials(),
      getQuizzes({ role: 'instructor' }),
      getInstructorAnalytics(),
    ]).then(([matRes, quizRes, instRes]) => {
      if (matRes.status === 'fulfilled' && matRes.value?.success) {
        setMaterialsList(matRes.value.data || []);
      }
      if (quizRes.status === 'fulfilled' && quizRes.value?.success) {
        setQuizzesList(quizRes.value.data || []);
      }
      if (instRes.status === 'fulfilled' && instRes.value?.success) {
        setCohortData(instRes.value.data);
      }
    });
  }, [courses.length]);

  const materialsCount = materialsList.length;
  const quizzesCount = quizzesList.length;
  const cohortSummary = cohortData?.cohortSummary;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Instructor Studio Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-medium mb-3">
            <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
            <span>Instructor / Trainer Studio</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            Manage Curriculum, Quizzes & Cohort Mastery
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed mb-6">
            Author courses, attach lecture notes and study materials, build topic-tagged quizzes, and monitor where learners need support.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={onOpenCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Create Course</span>
            </button>
            <Link
              to="/instructor/quizzes"
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors"
            >
              <ClipboardCheck className="w-4 h-4 text-emerald-400" />
              <span>Quiz Builder</span>
            </Link>
            <Link
              to="/instructor/analytics"
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors"
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Student Analytics</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Trainer KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Managed Courses
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{courses.length}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Study Materials
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{materialsCount}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Active Quizzes
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{quizzesCount}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Cohort Accuracy
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {cohortSummary ? `${cohortSummary.cohortAvgAccuracy}%` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Attention Alert if topics need review */}
      {cohortData?.topicsNeedingAttention?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-bold text-amber-900">
                Cohort Attention Required: {cohortData.topicsNeedingAttention.length} topic(s) below 70% accuracy
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                Lowest performing topic: <strong>{cohortData.topicsNeedingAttention[0].topic}</strong> ({cohortData.topicsNeedingAttention[0].accuracyPercentage}%). Consider adding extra study material or practice quizzes.
              </p>
            </div>
          </div>
          <Link
            to="/instructor/analytics"
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 px-3 py-1.5 rounded-lg shrink-0"
          >
            <span>Inspect Cohort</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Managed Courses Preview */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your Courses</h2>
            <p className="text-xs text-slate-500">Edit, delete, or add new courses for your organization</p>
          </div>
          <Link
            to="/instructor/courses"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
          >
            <span>Manage All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {error && <ErrorBanner message={error} onRetry={onRetry} />}
        {loading ? (
          <LoadingSpinner message="Loading instructor courses..." />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.slice(0, 3).map((course) => {
              const cid = String(course._id || course.id);
              const courseMaterialsCount = materialsList.filter(
                (m) => String(m.courseId?._id || m.courseId) === cid
              ).length;
              const courseQuizzesCount = quizzesList.filter(
                (q) => String(q.courseId?._id || q.courseId) === cid
              ).length;
              return (
                <CourseCard
                  key={cid}
                  course={course}
                  onDeleteCourse={onDeleteCourse}
                  onEditCourse={onEditCourse}
                  detailPath={`/instructor/courses/${cid}`}
                  instructorMode
                  materialsCount={courseMaterialsCount}
                  quizzesCount={courseQuizzesCount}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
