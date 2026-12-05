import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, X, ClipboardCheck } from 'lucide-react';
import { getMaterials, getQuizzes } from '../../services/api';
import CourseCard from '../../components/course/CourseCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import EmptyState from '../../components/common/EmptyState';

export default function InstructorCoursesPage({
  courses,
  loading,
  error,
  onRetry,
  onOpenCreateModal,
  onSeedDemo,
  onDeleteCourse,
  onEditCourse,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [materialsList, setMaterialsList] = useState([]);
  const [quizzesList, setQuizzesList] = useState([]);

  useEffect(() => {
    Promise.allSettled([getMaterials(), getQuizzes()]).then(([matRes, quizRes]) => {
      if (matRes.status === 'fulfilled' && matRes.value?.success) {
        setMaterialsList(matRes.value.data || []);
      }
      if (quizRes.status === 'fulfilled' && quizRes.value?.success) {
        setQuizzesList(quizRes.value.data || []);
      }
    });
  }, [courses.length]);

  const categories = [
    'All',
    'Engineering',
    'Computer Science',
    'Cloud & DevOps',
    'Product & Design',
    'Security',
  ];

  const filteredCourses = courses.filter((c) => {
    const matchesSearch =
      (c.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.instructor || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || c.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Course Management (Instructor)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Create, edit, or remove courses, and attach study materials or quizzes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/instructor/quizzes"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Build Quiz</span>
          </Link>
          <button
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create Course</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search courses to edit or manage..."
            className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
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

      {error && <ErrorBanner message={error} onRetry={onRetry} />}

      {loading ? (
        <LoadingSpinner message="Loading courses..." />
      ) : filteredCourses.length === 0 ? (
        <EmptyState onAddCourse={onOpenCreateModal} onSeedDemo={onSeedDemo} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => {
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
  );
}
