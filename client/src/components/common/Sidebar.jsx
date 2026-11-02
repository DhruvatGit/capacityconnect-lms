import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  BarChart3,
  Layers,
  Sparkles,
  Building2,
  CheckCircle2,
} from 'lucide-react';

export default function Sidebar() {
  const navItems = [
    { label: 'Overview', to: '/', icon: LayoutDashboard },
    { label: 'All Courses', to: '/courses', icon: BookOpen },
    { label: 'Topic Analytics', to: '/analytics', icon: BarChart3 },
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-r border-slate-800 select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center px-6 border-b border-slate-800 gap-3">
        <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-600/30">
          <Layers className="w-5 h-5" />
        </div>
        <div>
          <span className="font-semibold text-white tracking-tight text-base block leading-none">
            Capacity Connect
          </span>
          <span className="text-[11px] text-slate-400 font-mono tracking-wider uppercase mt-1 block">
            Enterprise LMS
          </span>
        </div>
      </div>

      {/* Organization Badge (Tenant Context) */}
      <div className="mx-4 my-4 p-3 bg-slate-800/60 rounded-lg border border-slate-700/60 flex items-center gap-2.5">
        <Building2 className="w-4 h-4 text-indigo-400 shrink-0" />
        <div className="overflow-hidden">
          <span className="text-xs font-medium text-white block truncate">
            Apex Institute of Tech
          </span>
          <span className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
            Demo Organization
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="px-3 py-2 flex-1 space-y-1">
        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 mb-2 font-mono">
          Learning Portal
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30 font-semibold'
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

      {/* Live Status Card */}
      <div className="p-4 mx-3 mb-4 rounded-lg bg-slate-800/40 border border-slate-700/50 text-xs">
        <div className="flex items-center gap-2 text-indigo-400 font-medium mb-1">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Prototype Active</span>
        </div>
        <p className="text-slate-400 text-[11px] leading-relaxed">
          Full-stack prototype connected to live MongoDB Atlas.
        </p>
      </div>

      {/* User Footer */}
      <div className="p-4 border-t border-slate-800 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-400/40 text-indigo-300 font-semibold text-xs flex items-center justify-center">
          JD
        </div>
        <div className="overflow-hidden flex-1">
          <p className="text-xs font-medium text-white truncate">Dhruv Prakash</p>
          <p className="text-[10px] text-slate-400 truncate">Student / Learner View</p>
        </div>
      </div>
    </aside>
  );
}

