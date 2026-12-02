import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, User, ArrowRight, Trash2, Edit2, AlertTriangle, X, Layers, ClipboardCheck, FileText } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function CourseCard({ course, onDeleteCourse, onEditCourse, detailPath, instructorMode = false, quizzesCount, materialsCount }) {
  const { canManageCourses } = useAuth();
  const canManageCourse = instructorMode && canManageCourses;
  const {
    _id,
    title,
    description,
    category = 'General',
    instructor = 'Faculty Instructor',
    level = 'Beginner',
    duration = '4 weeks',
    progress = 0,
    modules = [],
    thumbnailUrl,
  } = course;

  const [showConfirm, setShowConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Calculate total lessons across all modules
  const totalLessons = modules.reduce(
    (acc, mod) => acc + (mod.lessons ? mod.lessons.length : 0),
    0
  );

  const handleDeleteClick = (e) => {
    e.preventDefault(); // prevent Link navigation
    e.stopPropagation();
    setShowConfirm(true);
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!onDeleteCourse) return;
    setIsDeleting(true);
    try {
      await onDeleteCourse(_id, title);
    } finally {
      setIsDeleting(false);
      setShowConfirm(false);
    }
  };

  const handleCancelDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowConfirm(false);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden group relative">
      {/* Thumbnail Header */}
      <div className="relative h-44 bg-slate-100 overflow-hidden shrink-0">
        <img
          src={
            thumbnailUrl ||
            'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80'
          }
          alt={title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent" />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-white/95 text-slate-800 backdrop-blur-sm rounded-full shadow-sm">
            {category}
          </span>
          <span className="px-2 py-0.5 text-[10px] font-medium bg-slate-900/80 text-white backdrop-blur-sm rounded-full">
            {level}
          </span>
          {instructorMode && course.isPublished === false && (
            <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-500 text-white rounded-full">
              Draft
            </span>
          )}
        </div>

        {/* Action buttons (Edit & Delete) — strictly restricted to Instructor portal */}
        {canManageCourse && (onEditCourse || onDeleteCourse) && (
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-150">
            {onEditCourse && (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEditCourse(course);
                }}
                aria-label={`Edit course: ${title}`}
                className="p-1.5 rounded-lg bg-slate-900/70 text-slate-300 hover:bg-indigo-600 hover:text-white transition-colors backdrop-blur-sm"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}

            {onDeleteCourse && (
              <button
                onClick={handleDeleteClick}
                aria-label={`Delete course: ${title}`}
                className="p-1.5 rounded-lg bg-slate-900/70 text-slate-300 hover:bg-red-600 hover:text-white transition-colors backdrop-blur-sm"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Progress pill on thumbnail — learner mode only */}
        {!instructorMode && (
        <div className="absolute bottom-2.5 right-3">
          <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold bg-slate-950/80 text-emerald-400 rounded-md backdrop-blur-sm">
            {progress}% Completed
          </span>
        </div>
        )}

        {/* Instructor badge on thumbnail */}
        {instructorMode && (
        <div className="absolute bottom-2.5 right-3">
          <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold bg-emerald-900/85 text-emerald-300 rounded-md backdrop-blur-sm">
            {modules.length} Modules
          </span>
        </div>
        )}
      </div>

      {/* Body Content */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <User className="w-3.5 h-3.5 text-indigo-500" />
          <span className="font-medium text-slate-700">{instructor}</span>
        </div>

        <h3 className="text-base font-bold text-slate-900 tracking-tight line-clamp-1 mb-2 group-hover:text-indigo-600 transition-colors">
          {title}
        </h3>

        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed mb-4 flex-1">
          {description}
        </p>

        {/* Progress bar — learner mode only */}
        {!instructorMode && (
        <div className="mb-4">
          <div className="flex justify-between items-center text-[11px] mb-1">
            <span className="font-medium text-slate-600">Syllabus Progress</span>
            <span className="font-mono font-bold text-indigo-600">{progress}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                progress >= 80
                  ? 'bg-emerald-500'
                  : progress >= 40
                  ? 'bg-indigo-600'
                  : 'bg-amber-500'
              }`}
              style={{ width: `${Math.max(5, progress)}%` }}
            />
          </div>
        </div>
        )}

        {/* Instructor stats row — instructor mode only */}
        {instructorMode && (
        <div className="mb-4 flex items-center gap-3 text-[11px] font-mono text-slate-600 flex-wrap">
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            {modules.length} Module{modules.length !== 1 ? 's' : ''}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg">
            <FileText className="w-3.5 h-3.5 text-emerald-500" />
            {materialsCount != null ? materialsCount : '—'} Material{materialsCount !== 1 ? 's' : ''}
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg">
            <ClipboardCheck className="w-3.5 h-3.5 text-sky-500" />
            {quizzesCount != null ? quizzesCount : '—'} Quiz{quizzesCount !== 1 ? 'zes' : ''}
          </span>
        </div>
        )}

        {/* Metadata Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 font-mono text-[11px]">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {duration}
            </span>
            <span className="flex items-center gap-1 font-mono text-[11px]">
              <BookOpen className="w-3.5 h-3.5 text-slate-400" />
              {totalLessons > 0 ? `${totalLessons} lessons` : `${modules.length} modules`}
            </span>
          </div>

          <Link
            to={
              detailPath ||
              (instructorMode
                ? `/instructor/courses/${_id || course.id}`
                : `/learner/courses/${_id || course.id}`)
            }
            className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors ${
              instructorMode
                ? 'text-emerald-700 hover:text-emerald-900'
                : 'text-indigo-600 hover:text-indigo-800'
            }`}
          >
            <span>{instructorMode ? 'Manage Course' : 'View Syllabus'}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>

      {/* Inline confirmation dialog — overlays the card */}
      {canManageCourse && showConfirm && (
        <div
          className="absolute inset-0 bg-white/95 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center p-6 z-10 animate-fadeIn"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center mb-3">
            <AlertTriangle className="w-5 h-5 text-red-500" />
          </div>
          <h4 className="text-sm font-bold text-slate-900 text-center mb-1">Delete this course?</h4>
          <p className="text-xs text-slate-500 text-center mb-5 leading-relaxed">
            <span className="font-semibold text-slate-700">"{title}"</span> will be permanently
            removed from the course catalog. This cannot be undone.
          </p>
          <div className="flex gap-2 w-full max-w-xs">
            <button
              onClick={handleCancelDelete}
              disabled={isDeleting}
              className="flex-1 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="flex-1 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              {isDeleting ? (
                <>
                  <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Deleting…
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

