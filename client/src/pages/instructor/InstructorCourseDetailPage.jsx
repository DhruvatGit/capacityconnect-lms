import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Edit2,
  FileText,
  ClipboardCheck,
  ChevronDown,
  ChevronRight,
  Layers,
  BookOpen,
} from 'lucide-react';
import {
  getCourseById,
  getMaterials,
  getQuizzes,
  deleteMaterial,
} from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import StudyMaterialCard from '../../components/course/StudyMaterialCard';
import {
  extractCourseIdentifier,
  doesMaterialMatchCourse,
} from '../../utils/materials';

export default function InstructorCourseDetailPage({
  onEditCourse,
  coursesVersion = 0,
}) {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [materials, setMaterials] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [materialsError, setMaterialsError] = useState('');

  const [quizzes, setQuizzes] = useState([]);
  const [openModules, setOpenModules] = useState({});

  useEffect(() => {
    fetchCourseWorkspace();
  }, [id, coursesVersion]);

  const fetchCourseMaterials = async (courseData) => {
    try {
      setMaterialsLoading(true);
      setMaterialsError('');
      const targetCourseId = extractCourseIdentifier(courseData) || id;
      const res = await getMaterials({ courseId: targetCourseId });
      if (res?.success) {
        const list = Array.isArray(res.data) ? res.data : [];
        setMaterials(
          list.filter((mat) => doesMaterialMatchCourse(mat, courseData, id))
        );
      } else {
        setMaterials([]);
        setMaterialsError(res?.message || 'Failed to load study materials');
      }
    } catch (err) {
      setMaterials([]);
      setMaterialsError(
        err.response?.data?.message || err.message || 'Failed to load study materials'
      );
    } finally {
      setMaterialsLoading(false);
    }
  };

  const fetchCourseWorkspace = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getCourseById(id);
      if (res?.success && res.data) {
        const loadedCourse = res.data;
        setCourse(loadedCourse);

        const initialOpen = {};
        (loadedCourse.modules || []).forEach((_, idx) => {
          initialOpen[idx] = true;
        });
        setOpenModules(initialOpen);

        const targetCourseId = extractCourseIdentifier(loadedCourse) || id;
        const [_, quizRes] = await Promise.allSettled([
          fetchCourseMaterials(loadedCourse),
          getQuizzes({ courseId: targetCourseId, role: 'instructor' }),
        ]);

        if (quizRes.status === 'fulfilled' && quizRes.value?.success) {
          setQuizzes(Array.isArray(quizRes.value.data) ? quizRes.value.data : []);
        }
      } else {
        setError('Course not found');
      }
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to load course workspace'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMaterial = async (materialId) => {
    try {
      const res = await deleteMaterial(materialId);
      if (res?.success) {
        setMaterials((prev) =>
          prev.filter((m) => String(m._id || m.id) !== String(materialId))
        );
      }
    } catch (err) {
      setMaterialsError(
        err.response?.data?.message || err.message || 'Failed to remove material'
      );
    }
  };

  const toggleModule = (idx) => {
    setOpenModules((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  if (loading) {
    return <LoadingSpinner message="Loading instructor course workspace..." />;
  }

  if (error || !course) {
    return (
      <div className="space-y-4">
        <Link
          to="/instructor/courses"
          className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Manage Courses</span>
        </Link>
        <ErrorBanner message={error || 'Course not found'} onRetry={fetchCourseWorkspace} />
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
    modules = [],
  } = course;

  const courseIdentifier = extractCourseIdentifier(course) || id;
  const totalLessons = modules.reduce(
    (acc, m) => acc + (m.lessons ? m.lessons.length : 0),
    0
  );

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-12">
      {/* Back Navigation */}
      <Link
        to="/instructor/courses"
        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-emerald-700 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Manage Courses</span>
      </Link>

      {/* Course Management Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
                Instructor Management View
              </span>
              <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">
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
              <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-semibold text-xs flex items-center justify-center">
                {instructor ? instructor.charAt(0) : 'I'}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">{instructor}</p>
                <p className="text-[11px] text-slate-500">Course Owner / Instructor</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onEditCourse && (
                <button
                  type="button"
                  onClick={() => onEditCourse(course)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit Course</span>
                </button>
              )}
              <Link
                to={`/instructor/materials?courseId=${courseIdentifier}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add Study Material</span>
              </Link>
              <Link
                to="/instructor/quizzes"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Quiz Builder</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Instructor Metrics Sidebar (no learner personal progress) */}
        <div className="bg-slate-50 p-6 sm:p-8 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              Course Content Summary
            </h3>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  Modules
                </span>
                <span className="text-xl font-bold text-slate-900 flex items-center gap-1.5 mt-1">
                  <Layers className="w-4 h-4 text-slate-400" />
                  {modules.length}
                </span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  Lessons
                </span>
                <span className="text-xl font-bold text-slate-900 flex items-center gap-1.5 mt-1">
                  <BookOpen className="w-4 h-4 text-slate-400" />
                  {totalLessons}
                </span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  Materials
                </span>
                <span className="text-xl font-bold text-emerald-700 flex items-center gap-1.5 mt-1">
                  <FileText className="w-4 h-4 text-emerald-500" />
                  {materials.length}
                </span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">
                  Quizzes
                </span>
                <span className="text-xl font-bold text-sky-700 flex items-center gap-1.5 mt-1">
                  <ClipboardCheck className="w-4 h-4 text-sky-500" />
                  {quizzes.length}
                </span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed">
            <span className="font-semibold block mb-0.5">Instructor Portal Sync:</span>
            Study materials and quizzes published for this course appear immediately in the Learner course view and Quiz workspace.
          </div>
        </div>
      </div>

      {/* Published Study Materials for This Course */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Published Study Materials ({materials.length})
            </h2>
            <p className="text-xs text-slate-500">
              All lecture notes, videos, slides, and reference links attached to this course.
            </p>
          </div>

          <Link
            to={`/instructor/materials?courseId=${courseIdentifier}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold rounded-xl transition-colors self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add More in Materials Studio</span>
          </Link>
        </div>

        {materialsError && (
          <ErrorBanner
            message={materialsError}
            onRetry={() => fetchCourseMaterials(course)}
          />
        )}

        {materialsLoading ? (
          <LoadingSpinner message="Fetching published study materials..." />
        ) : materials.length === 0 ? (
          <div className="p-8 text-center bg-white border border-dashed border-slate-300 rounded-xl space-y-3">
            <FileText className="w-7 h-7 text-slate-300 mx-auto" />
            <div>
              <p className="text-xs font-semibold text-slate-700">
                No study materials attached to this course yet
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Publish lecture notes, videos, slides, or reference links to share with learners.
              </p>
            </div>
            <Link
              to={`/instructor/materials?courseId=${courseIdentifier}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Attach First Study Material</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {materials.map((mat) => (
              <StudyMaterialCard
                key={mat._id || mat.id}
                material={mat}
                accentColor="emerald"
                onDelete={handleDeleteMaterial}
              />
            ))}
          </div>
        )}
      </section>

      {/* Curriculum Syllabus Structure Overview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
              Syllabus Modules & Topics
            </h2>
            <p className="text-xs text-slate-500">
              Review module breakdown, lesson durations, and topic coverage.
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

              return (
                <div
                  key={module._id || mIdx}
                  className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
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
                          {moduleLessons.length} lesson{moduleLessons.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-mono font-medium text-slate-400">
                      Module {mIdx + 1}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-4 pt-1 divide-y divide-slate-100">
                      {moduleLessons.map((lesson, lIdx) => (
                        <div
                          key={lesson._id || lIdx}
                          className="py-3 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-2.5 flex-1">
                            <span className="text-[11px] font-mono text-slate-400 w-5">
                              {lIdx + 1}.
                            </span>
                            <span className="text-xs font-medium text-slate-800">
                              {lesson.title}
                            </span>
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
    </div>
  );
}
