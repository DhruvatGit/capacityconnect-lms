import React from 'react';
import {
  BarChart3,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  HelpCircle,
  Layers,
  Award,
} from 'lucide-react';

export default function AnalyticsPage() {
  const topicsData = [
    {
      topic: 'Client-Server Architecture',
      accuracy: 94,
      totalQuestions: 16,
      correct: 15,
      status: 'Mastered',
      color: 'bg-emerald-500',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      topic: 'RESTful API Design & Express',
      accuracy: 88,
      totalQuestions: 25,
      correct: 22,
      status: 'Mastered',
      color: 'bg-emerald-500',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      topic: 'NoSQL Schema Modeling & Indexes',
      accuracy: 75,
      totalQuestions: 20,
      correct: 15,
      status: 'Proficient',
      color: 'bg-indigo-600',
      badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    {
      topic: 'Asymptotic Complexity & Trees',
      accuracy: 62,
      totalQuestions: 13,
      correct: 8,
      status: 'Review Recommended',
      color: 'bg-amber-500',
      badge: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      topic: 'Distributed Consensus & CAP',
      accuracy: 42,
      totalQuestions: 12,
      correct: 5,
      status: 'Needs Immediate Attention',
      color: 'bg-rose-500',
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
    },
  ];

  return (
    <div className="space-y-8 animate-fadeIn max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-medium mb-2 font-mono">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
          <span>Core LMS Differentiator</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Topic-Wise Assessment Analytics
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
          Standard LMS platforms only tell you your overall grade. Capacity Connect tracks your comprehension across specific knowledge domains to pinpoint strengths and study gaps.
        </p>
      </div>

      {/* Mathematical Principle Card */}
      <div className="bg-slate-900 text-slate-300 rounded-2xl p-6 shadow-sm border border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-2">
          <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider font-mono">
            <Layers className="w-4 h-4" />
            <span>How Topic Analytics Works</span>
          </div>
          <h3 className="text-lg font-bold text-white tracking-tight">
            Backend Aggregation via Question Topic Tags
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Every question in an assessment is tagged with a topic domain. When a learner submits a quiz, the server computes accuracy per topic using the latest attempt rule to prevent score inflation from repeated retakes.
          </p>
        </div>

        <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700/60 text-center font-mono text-xs">
          <span className="text-slate-400 block mb-1 text-[11px]">Topic Accuracy Formula</span>
          <div className="text-indigo-300 font-bold text-sm bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
            (Σ Correct / Σ Total) × 100
          </div>
        </div>
      </div>

      {/* Topic Accuracy Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Personal Knowledge Mastery Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Aggregated across all completed module quizzes in your enrolled courses
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Mastered (&gt;80%)
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500 ml-2"></span> Gap (&lt;50%)
          </div>
        </div>

        <div className="space-y-6">
          {topicsData.map((item) => (
            <div key={item.topic} className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">{item.topic}</span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${item.badge}`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="flex items-center gap-3 font-mono">
                  <span className="text-slate-500 text-[11px]">
                    {item.correct}/{item.totalQuestions} Questions Correct
                  </span>
                  <span className="font-bold text-slate-900 text-sm w-12 text-right">
                    {item.accuracy}%
                  </span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${item.color}`}
                  style={{ width: `${item.accuracy}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Instructor Remediation Recommendation */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-6 flex items-start gap-4">
        <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-amber-900">
            Recommended Action: Review Distributed Consensus
          </h4>
          <p className="text-xs text-amber-800 leading-relaxed">
            Your accuracy in "Distributed Consensus & CAP" is 42%. We recommend revisiting Module 1 of <strong>Distributed Systems & Cloud Infrastructure</strong> before attempting the final assessment.
          </p>
        </div>
      </div>
    </div>
  );
}

