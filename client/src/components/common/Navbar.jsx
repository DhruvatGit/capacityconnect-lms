import React from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Database,
  GraduationCap,
  Briefcase,
  ClipboardCheck,
  BarChart3,
  ArrowLeftRight,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';

export default function Navbar({ onOpenCreateModal, onSeedDemo, isSeeding }) {
  const { role, isInstructor, switchRole } = usePortal();

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        {/* Active Portal Pill */}
        <div
          className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
            isInstructor
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-indigo-50 border-indigo-200 text-indigo-700'
          }`}
        >
          {isInstructor ? (
            <Briefcase className="w-3.5 h-3.5" />
          ) : (
            <GraduationCap className="w-3.5 h-3.5" />
          )}
          <span>{isInstructor ? 'Instructor (Trainer) Portal' : 'Learner Portal'}</span>
        </div>

        <button
          type="button"
          onClick={() => switchRole(isInstructor ? 'learner' : 'instructor')}
          className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          title="Switch between Learner and Instructor views"
        >
          <ArrowLeftRight className="w-3 h-3" />
          <span>Switch to {isInstructor ? 'Learner' : 'Instructor'}</span>
        </button>
      </div>

      {/* Role-specific Header Actions */}
      <div className="flex items-center gap-2.5">
        {isInstructor ? (
          <>
            <button
              onClick={onSeedDemo}
              disabled={isSeeding}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors disabled:opacity-50"
              title="Reset or populate demo courses"
            >
              <Database className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">{isSeeding ? 'Seeding...' : 'Seed Demo Data'}</span>
            </button>

            <button
              onClick={onOpenCreateModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg shadow-sm shadow-emerald-600/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Create Course</span>
            </button>
          </>
        ) : (
          <>
            <Link
              to="/learner/quizzes"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition-colors"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span>Take Quiz</span>
            </Link>
            <Link
              to="/learner/analytics"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm shadow-indigo-600/30 transition-all"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>My Analytics</span>
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
