import React from 'react';
import { BookOpen, Plus, Database } from 'lucide-react';

export default function EmptyState({ onAddCourse, onSeedDemo }) {
  return (
    <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center max-w-lg mx-auto my-8">
      <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
        <BookOpen className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900 mb-1">
        No courses found
      </h3>
      <p className="text-sm text-slate-500 mb-6">
        No courses match your query in the database. You can add a new course or populate the demonstration curriculum.
      </p>
      <div className="flex items-center justify-center gap-3">
        <button
          onClick={onSeedDemo}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors"
        >
          <Database className="w-4 h-4 text-slate-500" />
          <span>Populate Demo Courses</span>
        </button>
        <button
          onClick={onAddCourse}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm shadow-indigo-600/30 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Course</span>
        </button>
      </div>
    </div>
  );
}

