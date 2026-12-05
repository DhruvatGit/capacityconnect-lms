import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  BookOpen,
  Users,
  Plus,
  KeyRound,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Target,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAdminAnalytics, getMaterials, getQuizzes } from '../../services/api';
import CourseCard from '../../components/course/CourseCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function AdminDashboardPage({
  courses,
  loading,
  error,
  onRetry,
  onOpenCreateModal,
  onDeleteCourse,
  onEditCourse,
  onOpenChangePassword,
}) {
  const { user } = useAuth();
  const [adminStats, setAdminStats] = useState(null);
  const [materialsList, setMaterialsList] = useState([]);
  const [quizzesList, setQuizzesList] = useState([]);

  useEffect(() => {
    Promise.allSettled([getAdminAnalytics(), getMaterials(), getQuizzes()]).then(
      ([statsRes, matRes, quizRes]) => {
        if (statsRes.status === 'fulfilled' && statsRes.value?.success) {
          setAdminStats(statsRes.value.data);
        }
        if (matRes.status === 'fulfilled' && matRes.value?.success) {
          setMaterialsList(matRes.value.data || []);
        }
        if (quizRes.status === 'fulfilled' && quizRes.value?.success) {
          setQuizzesList(quizRes.value.data || []);
        }
      }
    );
  }, [courses.length]);

  const usersSummary = adminStats?.users || {};
  const enrollmentsSummary = adminStats?.enrollments || {};
  const metrics = adminStats?.metrics || {};
  const topicAccuracy = adminStats?.topicAccuracy || [];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Organization Admin Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-medium mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>Organization Administrator</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
              {user?.organizationName || 'Organization'} Administration
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed mb-6">
              Signed in as <span className="font-semibold text-white">{user?.name}</span> ({user?.email}). Manage users, roles, instructor assignments, learner enrollments, and organization-wide analytics.
            </p>

            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
              >
                <UserPlus className="w-4 h-4" />
                <span>Manage Users &amp; Enrollments</span>
              </Link>
              <button
                onClick={onOpenCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors"
              >
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Create Course</span>
              </button>
              <Link
                to="/instructor/analytics"
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors"
              >
                <TrendingUp className="w-4 h-4 text-indigo-400" />
                <span>Cohort Analytics</span>
              </Link>
              <button
                onClick={onOpenChangePassword}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors"
              >
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>Change Password</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-800/70 border border-slate-700/70 rounded-xl p-4 min-w-[240px] space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Building2 className="w-4 h-4 text-indigo-400" />
              <span className="font-semibold text-white">{user?.organizationName}</span>
            </div>
            <p className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
              Type: {user?.organizationType || 'institution'}
            </p>
            <p className="text-[11px] font-mono text-emerald-400">
              Active Members: {usersSummary.active ?? '—'} / {usersSummary.total ?? '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Organization-Wide Analytics KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Org Users
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{usersSummary.total ?? '—'}</p>
            <p className="text-[11px] text-slate-400">
              {usersSummary.instructors ?? 0} inst · {usersSummary.learners ?? 0} learners
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Courses &amp; Enrollments
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{courses.length}</p>
            <p className="text-[11px] text-slate-400">{enrollmentsSummary.total ?? 0} enrollments</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Avg Lesson Completion
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {metrics.avgLessonCompletion ?? 0}%
            </p>
            <p className="text-[11px] text-slate-400">Across enrolled learners</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Target className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Topic Quiz Accuracy
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">
              {metrics.avgAssessmentAccuracy ?? 0}%
            </p>
            <p className="text-[11px] text-slate-400">Latest Attempt Rule</p>
          </div>
        </div>
      </div>

      {/* Organization Topic-Wise Assessment Accuracy */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Organization Topic-Wise Assessment Accuracy
            </h2>
            <p className="text-xs text-slate-500">
              Aggregated from actual database quiz attempts using the Latest Attempt Rule
            </p>
          </div>
        </div>

        {topicAccuracy.length === 0 ? (
          <p className="text-xs text-slate-500">
            No quiz attempts recorded in this organization yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {topicAccuracy.map((t) => (
              <div key={`${t.courseId}-${t.topic}`} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{t.topic}</span>
                  <span className="font-mono font-bold text-indigo-700">
                    {t.accuracyPercentage}% ({t.questionsCorrect}/{t.questionsAttempted})
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      t.accuracyPercentage >= 80
                        ? 'bg-emerald-500'
                        : t.accuracyPercentage >= 60
                        ? 'bg-indigo-600'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${t.accuracyPercentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Courses Overview */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Organization Courses</h2>
            <p className="text-xs text-slate-500">
              Manage course catalog, instructor assignments, modules, and assessments
            </p>
          </div>
          <Link
            to="/instructor/courses"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
          >
            <span>Open Course Manager</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading && <LoadingSpinner message="Loading organization courses..." />}
        {!loading && error && <ErrorBanner message={error} onRetry={onRetry} />}
        {!loading && !error && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.slice(0, 6).map((course) => {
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
                  instructorMode
                  detailPath={`/instructor/courses/${cid}`}
                  onDeleteCourse={onDeleteCourse}
                  onEditCourse={onEditCourse}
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
