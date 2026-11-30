import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Award,
  BookOpen,
  Clock,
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
} from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function AnalyticsPage() {
  const [topics, setTopics] = useState([]);
  const [summary, setSummary] = useState(null);
  const [courses, setCourses] = useState([]);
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
      getCourses()
        .then((res) => {
          if (res?.success && res.data) setCourses(res.data);
        })
        .catch(() => {});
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
    return <LoadingSpinner message="Loading topic-wise analytics..." />;
  }

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold mb-2 font-mono">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Learner Topic Mastery</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Topic-Wise Learning Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Track your comprehension across specific knowledge domains, compare quiz accuracy with syllabus completion, and see what to study next.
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

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Overall Mastery</span>
            <Award className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary ? `${summary.overallMasteryScore}%` : '0%'}
          </p>
          <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div className="bg-indigo-600 h-2 rounded-full" style={{ width: `${summary?.overallMasteryScore || 0}%` }} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Topics Mastered</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary?.completedTopics || 0}{' '}
            <span className="text-sm font-medium text-slate-400">/ {summary?.totalTopics || 0}</span>
          </p>
          <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full"
              style={{
                width: `${summary?.totalTopics ? Math.round((summary.completedTopics / summary.totalTopics) * 100) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Avg Quiz Accuracy</span>
            <Target className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {summary ? `${summary.averageAccuracy}%` : '0%'}{' '}
            <span className="text-xs font-mono text-slate-400">
              ({summary?.totalQuestionsCorrect || 0}/{summary?.totalQuestionsAttempted || 0})
            </span>
          </p>
          <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div className="bg-sky-500 h-2 rounded-full" style={{ width: `${summary?.averageAccuracy || 0}%` }} />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 font-mono uppercase">
            <span>Focus Areas</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-3xl font-extrabold text-rose-600 mt-2">{summary?.focusAreasCount || 0}</p>
          <p className="text-[11px] text-slate-400 mt-3 font-mono flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {summary?.totalStudyTimeMinutes || 0} mins studied
          </p>
        </div>
      </div>

      {/* Automated Plain-English Insights */}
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
                  <span className="text-slate-500">Quiz Accuracy</span>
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
                  <span className="text-slate-500">Lesson Completion</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {item.completionPercentage}% ({item.completedLessons}/{item.totalLessons} lessons)
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-slate-400" style={{ width: `${item.completionPercentage}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
