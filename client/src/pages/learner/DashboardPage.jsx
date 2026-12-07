import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  Sparkles,
  Layers,
} from 'lucide-react';
import CourseCard from '../../components/course/CourseCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function DashboardPage({
  courses,
  loading,
  error,
  onRetry,
}) {
  // Compute aggregate stats from real courses
  const totalCourses = courses.length;
  const avgProgress =
    totalCourses > 0
      ? Math.round(courses.reduce((acc, c) => acc + (c.progress || 0), 0) / totalCourses)
      : 0;

  const totalLessons = courses.reduce((acc, c) => {
    return (
      acc +
      (c.modules || []).reduce(
        (mAcc, m) => mAcc + (m.lessons ? m.lessons.length : 0),
        0
      )
    );
  }, 0);

  // In-progress courses (highest progress or first 2)
  const inProgressCourses = [...courses]
    .sort((a, b) => (b.progress || 0) - (a.progress || 0))
    .slice(0, 2);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial-gradient from-indigo-500/10 to-transparent pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-medium mb-3">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            <span>Capacity Connect LMS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            Welcome to the Learning Portal
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed mb-6">
            Track your course syllabi, monitor lesson completion, and explore topic-level assessment analytics across your organization.
          </p>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/learner/courses"
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-indigo-600/30 transition-all"
            >
              <BookOpen className="w-4 h-4" />
              <span>Browse Full Catalog</span>
            </Link>
            <Link
              to="/learner/analytics"
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors"
            >
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <span>View Topic Analytics</span>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Active Courses
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{totalCourses}</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Avg. Progress
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{avgProgress}%</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Total Lessons
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-0.5">{totalLessons}</p>
          </div>
        </div>

        <Link
          to="/learner/analytics"
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-indigo-300 transition-colors flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider font-mono">
              Topic Analytics
            </p>
            <p className="text-base font-bold text-indigo-600 mt-0.5">View Analytics</p>
          </div>
        </Link>
      </div>

      {/* Error Banner if API fails */}
      {error && <ErrorBanner message={error} onRetry={onRetry} />}

      {/* In-Progress Section */}
      {inProgressCourses.length > 0 && !loading && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                Continue Learning
              </h2>
              <p className="text-xs text-slate-500">Pick up where you left off</p>
            </div>
            <Link
              to="/learner/courses"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 transition-colors"
            >
              <span>View All Courses</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {inProgressCourses.map((course) => (
              <div
                key={course._id}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between hover:border-indigo-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700">
                      {course.category}
                    </span>
                    <span className="text-xs font-mono font-bold text-indigo-600">
                      {course.progress}%
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-1 line-clamp-1">
                    {course.title}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-4">
                    {course.description}
                  </p>
                </div>

                <div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-3">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${Math.max(5, course.progress)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">{course.instructor}</span>
                    <Link
                      to={`/learner/courses/${course._id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <span>Continue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Course Grid / Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Featured Curricula
            </h2>
            <p className="text-xs text-slate-500">Your enrolled courses</p>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner message="Loading your courses..." />
        ) : courses.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center">
            <BookOpen className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-900 mb-1">No assigned courses yet</h3>
            <p className="text-xs text-slate-500">
              Once your organization administrator enrolls you in a course, it will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.slice(0, 3).map((course) => (
              <CourseCard
                key={course._id}
                course={course}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

