import React from 'react';
import { Plus, Database, Sparkles } from 'lucide-react';

export default function Navbar({ onOpenCreateModal, onSeedDemo, isSeeding }) {
  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-full text-[11px] font-medium text-emerald-700 font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>MongoDB Atlas: Connected</span>
        </div>
        <span className="text-xs text-slate-400">|</span>
        <span className="text-xs font-medium text-slate-600 hidden sm:inline">
          Port: <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">5001</code>
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={onSeedDemo}
          disabled={isSeeding}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors disabled:opacity-50"
          title="Reset or populate demo courses"
        >
          <Database className="w-3.5 h-3.5 text-slate-500" />
          <span>{isSeeding ? 'Seeding...' : 'Seed Demo Data'}</span>
        </button>

        <button
          onClick={onOpenCreateModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg shadow-sm shadow-indigo-600/30 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Add Course</span>
        </button>
      </div>
    </header>
  );
}

