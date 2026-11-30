import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  BarChart3,
  Layers,
  Building2,
  GraduationCap,
  Briefcase,
  FileText,
  ClipboardCheck,
  Users,
} from 'lucide-react';
import { usePortal } from '../../context/PortalContext';

export default function Sidebar() {
  const { role, isInstructor, currentUser, switchRole } = usePortal();

  const learnerNav = [
    { label: 'Overview', to: '/learner/dashboard', icon: LayoutDashboard },
    { label: 'Browse Courses', to: '/learner/courses', icon: BookOpen },
    { label: 'Quizzes & Practice', to: '/learner/quizzes', icon: ClipboardCheck },
    { label: 'Topic Analytics', to: '/learner/analytics', icon: BarChart3 },
  ];

  const instructorNav = [
    { label: 'Trainer Overview', to: '/instructor/dashboard', icon: LayoutDashboard },
    { label: 'Manage Courses', to: '/instructor/courses', icon: BookOpen },
    { label: 'Study Materials', to: '/instructor/materials', icon: FileText },
    { label: 'Quiz Builder', to: '/instructor/quizzes', icon: ClipboardCheck },
    { label: 'Student Analytics', to: '/instructor/analytics', icon: Users },
  ];

  const navItems = isInstructor ? instructorNav : learnerNav;

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-r border-slate-800 select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold shadow-md transition-colors ${
            isInstructor
              ? 'bg-emerald-600 shadow-emerald-600/30'
              : 'bg-indigo-600 shadow-indigo-600/30'
          }`}
        >
          <Layers className="w-5 h-5" />
        </div>
        <div>
          <span className="font-semibold text-white tracking-tight text-base block leading-none">
            Capacity Connect
          </span>
          <span className="text-[10px] text-slate-400 font-mono tracking-wider uppercase mt-1 block">
            {isInstructor ? 'Instructor Studio' : 'Learner Portal'}
          </span>
        </div>
      </div>

      {/* Role / Portal Switcher */}
      <div className="mx-3 mt-4 p-1.5 bg-slate-800/80 rounded-xl border border-slate-700/60">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 px-2 pb-1.5">
          Switch Portal View
        </div>
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => switchRole('learner')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
              role === 'learner'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Learner</span>
          </button>
          <button
            type="button"
            onClick={() => switchRole('instructor')}
            className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
              role === 'instructor'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Instructor</span>
          </button>
        </div>
      </div>

      {/* Organization Badge */}
      <div className="mx-3 my-3 p-3 bg-slate-800/40 rounded-lg border border-slate-700/50 flex items-center gap-2.5">
        <Building2 className={`w-4 h-4 shrink-0 ${isInstructor ? 'text-emerald-400' : 'text-indigo-400'}`} />
        <div className="overflow-hidden">
          <span className="text-xs font-medium text-white block truncate">
            {currentUser.organization}
          </span>
          <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
            Active Workspace
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="px-3 py-2 flex-1 space-y-1">
        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2 font-mono">
          {isInstructor ? 'Trainer Workspace' : 'Learning Portal'}
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? isInstructor
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30 font-semibold'
                      : 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      {/* User Footer */}
      <div className="p-4 border-t border-slate-800 flex items-center gap-3">
        <div
          className={`w-8 h-8 rounded-full border font-semibold text-xs flex items-center justify-center ${
            isInstructor
              ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
              : 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300'
          }`}
        >
          {currentUser.initials}
        </div>
        <div className="overflow-hidden flex-1">
          <p className="text-xs font-medium text-white truncate">{currentUser.name}</p>
          <p className="text-[10px] text-slate-400 truncate">{currentUser.subtitle}</p>
        </div>
      </div>
    </aside>
  );
}
