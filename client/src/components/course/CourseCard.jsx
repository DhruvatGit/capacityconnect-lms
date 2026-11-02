import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, BookOpen, User, ArrowRight } from 'lucide-react';

export default function CourseCard({ course }) {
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

  // Calculate total lessons across all modules
  const totalLessons = modules.reduce(
    (acc, mod) => acc + (mod.lessons ? mod.lessons.length : 0),
    0
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col overflow-hidden group">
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
        </div>

        {/* Progress pill on thumbnail */}
        <div className="absolute bottom-2.5 right-3">
          <span className="px-2.5 py-0.5 text-[11px] font-mono font-semibold bg-slate-950/80 text-emerald-400 rounded-md backdrop-blur-sm">
            {progress}% Completed
          </span>
        </div>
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

        {/* Progress bar */}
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
            to={`/courses/${_id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
          >
            <span>View Syllabus</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>
    </div>
  );
}

