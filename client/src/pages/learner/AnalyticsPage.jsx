import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Award,
  BookOpen,
  RefreshCw,
  Search,
  Filter,
  Target,
  ClipboardCheck,
} from 'lucide-react';
import {
  getTopicAnalytics,
  getAnalyticsSummary,
  getCourses,
  getQuizAttempts,
} from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function AnalyticsPage() {
  const [topics, setTopics] = useState([]);
  const [summary, setSummary] = useState(null);
  const [courses, setCourses] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    fetchTopicData(false);
  }, [selectedCourse, statusFilter]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      setError('');
      await fetchTopicData(true);
      const [coursesRes, attRes] = await Promise.all([
        getCourses().catch(() => ({ success: false })),
        getQuizAttempts().catch(() => ({ success: false })),
      ]);
      if (coursesRes?.success && coursesRes.data) setCourses(coursesRes.data);
      if (attRes?.success && attRes.data) setAttempts(attRes.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Unable to load analytics data.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTopicData = async (isInitial = false) => {
    try {
      if (!isInitial) setRefreshing(true);
      setError('');

      const params = {};
      if (selectedCourse !== 'all') params.courseId = selectedCourse;
      if (statusFilter !== 'all') params.status = statusFilter;

      const [topicsRes, summaryRes] = await Promise.all([
        getTopicAnalytics(params),
        getAnalyticsSummary({ courseId: selectedCourse !== 'all' ? selectedCourse : undefined }),
      ]);

      if (topicsRes?.success) setTopics(topicsRes.data || []);
      if (summaryRes?.success) setSummary(summaryRes.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to refresh topic analytics.');
    } finally {
      setRefreshing(false);
    }
  };

  const displayedTopics = useMemo(() => {
    return topics.filter((item) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.topic.toLowerCase().includes(q) ||
        (item.courseTitle && item.courseTitle.toLowerCase().includes(q))
      );
    });
  }, [topics, searchQuery]);

  const availableCourses = useMemo(() => {
    if (courses.length > 0) return courses;
    const unique = new Map();
    topics.forEach((t) => {
      if (t.courseId && t.courseTitle && !unique.has(String(t.courseId))) {
        unique.set(String(t.courseId), { _id: t.courseId, title: t.courseTitle });
      }
    });
    return Array.from(unique.values());
  }, [courses, topics]);

  const getStatusConfig = (status) => {
    switch (status) {
      case 'Mastered':
        return { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', bar: 'bg-emerald-500', icon: CheckCircle2 };
      case 'Strong':
        return { badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', bar: 'bg-indigo-600', icon: Award };
      case 'On Track':
        return { badge: 'bg-amber-50 text-amber-700 border-amber-200', bar: 'bg-amber-500', icon: TrendingUp };
      default:
        return { badge: 'bg-rose-50 text-rose-700 border-rose-200', bar: 'bg-rose-500', icon: AlertCircle };
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading your learning progress & topic analytics..." />;
  }

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold mb-2 font-mono">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Progress &amp; Topic Accuracy</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            My Learning History &amp; Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Real-time Lesson Completion Percentage and Topic-Wise Assessment Accuracy Percentage (using the Latest Attempt Rule).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchTopicData(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-600' : 'text-slate-500'}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <Link
            to="/learner/quizzes"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Take a Quiz</span>
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => fetchTopicData(false)} />}

      {/* Agreed Metrics KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Lesson Completion</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary?.lessonCompletionPercentage ?? 0}%
          </p>
          <p className="text-[11px] text-slate-500 font-mono mt-1">
            {summary?.completedLessons || 0} / {summary?.totalLessons || 0} lessons completed
          </p>
          <div className="mt-2.5 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${summary?.lessonCompletionPercentage || 0}%` }} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Topic Quiz Accuracy</span>
            <Target className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary?.averageAccuracy ?? 0}%{' '}
            <span className="text-xs font-mono text-slate-400">
              ({summary?.totalQuestionsCorrect || 0}/{summary?.totalQuestionsAttempted || 0})
            </span>
          </p>
          <p className="text-[11px] text-slate-500 font-mono mt-1">Latest Attempt Rule</p>
          <div className="mt-2.5 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div className="bg-indigo-600 h-2 rounded-full" style={{ width: `${summary?.averageAccuracy || 0}%` }} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Topics Mastered</span>
            <Award className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary?.completedTopics || 0}{' '}
            <span className="text-sm font-medium text-slate-400">/ {summary?.totalTopics || 0}</span>
          </p>
          <p className="text-[11px] text-slate-500 font-mono mt-1">
            &ge;85% latest topic accuracy
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Topics Needing Review</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-3xl font-extrabold text-rose-600 mt-2">{summary?.focusAreasCount || 0}</p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono">
            {summary?.latestQuizzesCount || 0} quizzes evaluated
          </p>
        </div>
      </div>

      {/* Course Lesson Completion Breakdown */}
      {summary?.coursesProgress?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Enrolled Course Lesson Completion</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.coursesProgress.map((cp) => (
              <Link
                key={cp.courseId}
                to={`/learner/courses/${cp.courseId}`}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-indigo-300 transition-colors space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{cp.courseTitle}</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {cp.completionPercentage}% ({cp.completedLessons}/{cp.totalLessons})
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${cp.completionPercentage}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Insights */}
      {summary?.insights && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 flex items-start gap-4">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900 font-mono">
                Recommended Next Step
              </span>
              <p className="text-xs text-amber-900 leading-relaxed">{summary.insights.recommendation}</p>
            </div>
          </div>

          <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-5 flex items-start gap-4">
            <Award className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-900 font-mono">
                Top Strength
              </span>
              <p className="text-xs text-emerald-900 leading-relaxed">{summary.insights.topStrength}</p>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search topic or course..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-700"
            >
              <option value="all">All Courses</option>
              {availableCourses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-700"
            >
              <option value="all">All Statuses</option>
              <option value="Mastered">Mastered (&ge;85%)</option>
              <option value="Strong">Strong (70-84%)</option>
              <option value="On Track">On Track (50-69%)</option>
              <option value="Needs Practice">Needs Practice (&lt;50%)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Topic Breakdown Cards */}
      {displayedTopics.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
          No topic assessment attempts recorded yet. Complete a quiz in one of your enrolled courses to see your topic-wise accuracy breakdown.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedTopics.map((item) => {
            const cfg = getStatusConfig(item.status);
            const StatusIcon = cfg.icon;
            return (
              <div
                key={item._id || item.topic}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-semibold text-indigo-600 font-mono block">
                      {item.courseTitle}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{item.topic}</h3>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-semibold border flex items-center gap-1 shrink-0 ${cfg.badge}`}>
                    <StatusIcon className="w-3 h-3" />
                    {item.status}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Latest Topic Accuracy</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {item.accuracyPercentage}% ({item.questionsCorrect}/{item.questionsAttempted} correct)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${cfg.bar}`} style={{ width: `${item.accuracyPercentage}%` }} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Course Lesson Completion</span>
                    <span className="font-bold text-slate-900 font-mono">
                      {item.completionPercentage}% ({item.completedLessons}/{item.totalLessons} lessons)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${item.completionPercentage}%` }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quiz Attempt History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-indigo-600" />
          My Assessment Attempt History
        </h2>
        {attempts.length === 0 ? (
          <p className="text-xs text-slate-500">No quiz submissions yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {attempts.map((a) => (
              <div key={a._id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900">{a.quizTitle}</span>
                  <span className="block text-[11px] text-slate-400 font-mono">
                    {a.courseTitle} &bull; Topic: {a.topic}
                  </span>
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
                    {a.percentage}% ({a.passed ? 'Passed' : 'Failed'})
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
