import React from 'react';
import { BookOpen, Plus, Database, X } from 'lucide-react';

export default function EmptyState({
  onAddCourse,
  onSeedDemo,
  title = 'No courses found',
  description = 'No courses match your query in the database. You can add a new course or populate the demonstration curriculum.',
  actionLabel = 'Create Course',
  showSeedDemo = true,
  onResetFilters = null,
}) {
  return (
    <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center max-w-lg mx-auto my-8">
      <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
        <BookOpen className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900 mb-1">
        {title}
      </h3>
      <p className="text-sm text-slate-500 mb-6">
        {description}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {onResetFilters && (
          <button
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors"
          >
            <X className="w-4 h-4 text-slate-500" />
            <span>Clear Filters</span>
          </button>
        )}
        {showSeedDemo && onSeedDemo && (
          <button
            onClick={onSeedDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors"
          >
            <Database className="w-4 h-4 text-slate-500" />
            <span>Populate Demo Courses</span>
          </button>
        )}
        {onAddCourse && (
          <button
            onClick={onAddCourse}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{actionLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}

