import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ClipboardCheck, X, BookOpen } from 'lucide-react';
import CourseCard from '../../components/course/CourseCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';

export default function CoursesPage({
  courses,
  loading,
  error,
  onRetry,
  onSeedDemo,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = [
    'All',
    'Engineering',
    'Computer Science',
    'Cloud & DevOps',
    'Product & Design',
    'Security',
  ];

  // Filter courses locally for instant feedback
  const filteredCourses = courses.filter((c) => {
    const matchesSearch =
      (c.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.instructor || '').toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCategory =
      selectedCategory === 'All' || c.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Course Catalog
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Browse structured courses, syllabi, and assessment modules across your organization.
          </p>
        </div>

        <Link
          to="/learner/quizzes"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm shadow-indigo-600/30 transition-all self-start sm:self-auto"
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Quizzes & Practice</span>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by title, instructor, or keywords..."
            className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Error state */}
      {error && <ErrorBanner message={error} onRetry={onRetry} />}

      {/* Course Count */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>
          Showing <span className="font-semibold text-slate-800">{filteredCourses.length}</span>{' '}
          of <span className="font-semibold text-slate-800">{courses.length}</span> total courses
        </span>
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="text-indigo-600 hover:underline"
          >
            Clear search
          </button>
        )}
      </div>

      {/* Course Cards Grid */}
      {loading ? (
        <LoadingSpinner message="Loading your enrolled courses..." />
      ) : courses.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center max-w-lg mx-auto my-4">
          <BookOpen className="w-8 h-8 text-indigo-400 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-900 mb-1">No enrolled courses yet</h3>
          <p className="text-xs text-slate-500">
            You are not enrolled in any published courses yet. Ask your organization administrator to enroll you.
          </p>
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center max-w-lg mx-auto my-4">
          <Search className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-900 mb-1">No courses match your search</h3>
          <p className="text-xs text-slate-500 mb-4">
            No results for{' '}
            <span className="font-medium text-slate-700">"{searchTerm || selectedCategory}"</span>.
            Try a different keyword or category.
          </p>
          <button
            onClick={() => { setSearchTerm(''); setSelectedCategory('All'); }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <CourseCard
              key={course._id}
              course={course}
              detailPath={`/learner/courses/${course._id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

