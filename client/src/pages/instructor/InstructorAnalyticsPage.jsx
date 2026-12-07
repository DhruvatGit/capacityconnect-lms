import React, { useState, useEffect } from 'react';
import {
  Users,
  AlertCircle,
  TrendingUp,
  CheckCircle2,
  Award,
  RefreshCw,
  ClipboardCheck,
} from 'lucide-react';
import { getInstructorAnalytics, getQuizAttempts } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function InstructorAnalyticsPage() {
  const [data, setData] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError('');
      const [instRes, attRes] = await Promise.all([
        getInstructorAnalytics(),
        getQuizAttempts(),
      ]);
      if (instRes?.success) setData(instRes.data);
      if (attRes?.success) setAttempts(attRes.data || []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load student analytics');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner message="Aggregating cohort and student analytics..." />;
  }

  const summary = data?.cohortSummary || {};
  const learners = data?.learners || [];
  const topicsNeedingAttention = data?.topicsNeedingAttention || [];
  const topicsBreakdown = data?.topicsBreakdown || [];

  const getLearnerBadge = (status) => {
    if (status === 'Excelling') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'On Track') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    if (status === 'No Attempts Yet') return 'bg-slate-100 text-slate-600 border-slate-200';
    return 'bg-rose-50 text-rose-700 border-rose-200';
  };

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Student & Cohort Analytics (Instructor)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monitor learner completion, quiz accuracy across topics, and identify students or domains needing intervention.
          </p>
        </div>

        <button
          onClick={fetchData}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-sm self-start"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
          <span>Refresh Cohort Data</span>
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchData} />}

      {/* Cohort KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Active Learners</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{summary.totalLearners || 0}</p>
          <p className="text-[11px] text-slate-400 mt-1">Across organization courses</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Cohort Avg Accuracy</span>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{summary.cohortAvgAccuracy || 0}%</p>
          <p className="text-[11px] text-slate-400 mt-1">Across all graded quizzes</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Avg Lesson Completion</span>
            <TrendingUp className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{summary.cohortAvgCompletion || 0}%</p>
          <p className="text-[11px] text-slate-400 mt-1">Syllabus progress</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Need Support</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-3xl font-extrabold text-rose-600 mt-2">
            {summary.learnersNeedingSupport || 0}
          </p>
          <p className="text-[11px] text-rose-600/80 mt-1">
            {summary.topicsNeedingAttentionCount || 0} weak topic(s) detected
          </p>
        </div>
      </div>

      {/* Topics Needing Attention */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Topic-Wise Cohort Performance</h2>
            <p className="text-xs text-slate-500">
              Topics sorted by accuracy to highlight curriculum areas requiring additional review
            </p>
          </div>
          {topicsNeedingAttention.length > 0 && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
              {topicsNeedingAttention.length} Need Attention
            </span>
          )}
        </div>

        {topicsBreakdown.length === 0 ? (
          <p className="text-xs text-slate-500">
            No quiz attempts recorded for your courses yet. Topic accuracy appears once enrolled learners submit quizzes.
          </p>
        ) : (
        <div className="space-y-4">
          {[...topicsBreakdown]
            .sort((a, b) => a.accuracyPercentage - b.accuracyPercentage)
            .map((t) => {
              const isWeak = t.accuracyPercentage < 60;
              const isMid = t.accuracyPercentage >= 60 && t.accuracyPercentage < 80;
              return (
                <div key={t._id || `${t.courseId}-${t.topic}`} className="space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{t.topic}</span>
                      <span className="text-[11px] text-slate-400 font-mono">({t.courseTitle})</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono">
                      <span className="text-slate-500">
                        {t.questionsCorrect}/{t.questionsAttempted} correct
                      </span>
                      <span
                        className={`font-bold ${
                          isWeak ? 'text-rose-600' : isMid ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      >
                        {t.accuracyPercentage}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isWeak ? 'bg-rose-500' : isMid ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${t.accuracyPercentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
        </div>
        )}
      </div>

      {/* Individual Learner Progress Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Learner Performance Roster</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track individual learners' progress, average quiz accuracy, and weakest topic
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-mono uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Learner</th>
                <th className="px-6 py-3">Avg Completion</th>
                <th className="px-6 py-3">Avg Quiz Accuracy</th>
                <th className="px-6 py-3">Weakest Topic</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {learners.map((l) => (
                <tr key={l.learnerId} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4 font-semibold text-slate-900">
                    {l.learnerName}
                    <span className="block text-[11px] font-normal text-slate-400">
                      {l.quizzesTaken} quizzes taken
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono">{l.avgCompletion}%</td>
                  <td className="px-6 py-4 font-mono font-bold text-slate-900">{l.avgAccuracy}%</td>
                  <td className="px-6 py-4 text-slate-600">
                    {l.quizzesTaken > 0 && l.weakestTopic && l.weakestTopic !== 'N/A' ? (
                      <>
                        {l.weakestTopic}{' '}
                        <span className="text-[11px] font-mono text-rose-600">({l.weakestAccuracy}%)</span>
                      </>
                    ) : (
                      <span className="text-slate-400">No attempts yet</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getLearnerBadge(l.status)}`}>
                      {l.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Quiz Submissions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-emerald-600" />
          Recent Quiz Submissions
        </h2>
        {attempts.length === 0 ? (
          <p className="text-xs text-slate-500">No quiz attempts recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {attempts.slice(0, 6).map((a) => (
              <div key={a._id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900">{a.learnerName}</span>{' '}
                  <span className="text-slate-500">completed</span>{' '}
                  <span className="font-semibold text-slate-800">{a.quizTitle}</span>
                  <span className="block text-[11px] text-slate-400 font-mono">Topic: {a.topic}</span>
                </div>
                <div className="flex items-center gap-3 font-mono">
                  <span className="text-slate-600">
                    {a.score}/{a.totalQuestions}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${
                      a.passed ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {a.percentage}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
