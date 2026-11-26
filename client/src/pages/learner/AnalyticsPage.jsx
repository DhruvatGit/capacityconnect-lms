import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Award,
  Layers,
  BookOpen,
  Clock,
  RefreshCw,
  Search,
  Filter,
  PlusCircle,
  ChevronRight,
  Database,
  ArrowUpRight,
  HelpCircle,
  X,
  Target,
} from 'lucide-react';
import {
  getTopicAnalytics,
  getAnalyticsSummary,
  recordPracticeAttempt,
  seedDemoAnalytics,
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
  const [isSeeding, setIsSeeding] = useState(false);
  const [notification, setNotification] = useState(null);

  // Modal State for logging practice attempt
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTopic, setModalTopic] = useState(null);
  const [questionsAttempted, setQuestionsAttempted] = useState(5);
  const [questionsCorrect, setQuestionsCorrect] = useState(4);
  const [timeSpentMinutes, setTimeSpentMinutes] = useState(15);
  const [isSubmittingPractice, setIsSubmittingPractice] = useState(false);
  const [modalError, setModalError] = useState('');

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

      // Fetch topic data and summary immediately
      await fetchTopicData(true);

      // Fetch course list in the background without blocking analytics render
      getCourses()
        .then((courseRes) => {
          if (courseRes && courseRes.success && courseRes.data) {
            setCourses(courseRes.data);
          }
        })
        .catch((cErr) => {
          console.warn('Non-blocking course list notice:', cErr?.message);
        });
    } catch (err) {
      console.error('Analytics load error:', err);
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to load analytics data from server.'
      );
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
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const [topicsRes, summaryRes] = await Promise.all([
        getTopicAnalytics(params),
        getAnalyticsSummary({ courseId: selectedCourse !== 'all' ? selectedCourse : undefined }),
      ]);

      if (topicsRes && topicsRes.success) {
        setTopics(topicsRes.data || []);
      }
      if (summaryRes && summaryRes.success) {
        setSummary(summaryRes.data);
      }
    } catch (err) {
      console.error('Failed to fetch topic data:', err);
      setError(
        err.response?.data?.message ||
        err.message ||
        'Failed to synchronize analytics with MongoDB.'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleSeedDemoAnalytics = async () => {
    try {
      setIsSeeding(true);
      setError('');
      const res = await seedDemoAnalytics();
      if (res && res.success) {
        await fetchTopicData(false);
        setNotification({
          type: 'success',
          title: 'Analytics Synchronized',
          message: 'Topic performance metrics refreshed from curriculum structure.',
        });
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      setError('Failed to seed analytics: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSeeding(false);
    }
  };

  const handleOpenPracticeModal = (topicItem) => {
    setModalTopic(topicItem);
    setQuestionsAttempted(5);
    setQuestionsCorrect(4);
    setTimeSpentMinutes(15);
    setModalError('');
    setIsModalOpen(true);
  };

  const handleSubmitPractice = async (e) => {
    e.preventDefault();
    if (!modalTopic) return;
    setModalError('');

    const attempted = Number(questionsAttempted);
    const correct = Number(questionsCorrect);
    const minutes = Number(timeSpentMinutes);

    if (isNaN(attempted) || attempted <= 0) {
      setModalError('Please enter at least 1 question attempted.');
      return;
    }
    if (isNaN(correct) || correct < 0 || correct > attempted) {
      setModalError(`Questions correct must be between 0 and ${attempted}.`);
      return;
    }

    try {
      setIsSubmittingPractice(true);
      const payload = {
        topicId: modalTopic._id,
        courseId: modalTopic.courseId,
        topic: modalTopic.topic,
        questionsAttempted: attempted,
        questionsCorrect: correct,
        timeSpentMinutes: minutes,
      };

      const res = await recordPracticeAttempt(payload);
      if (res && res.success) {
        // Immediate optimistic update of local topics state
        if (res.data) {
          setTopics((prev) =>
            prev.map((t) =>
              (t._id && t._id === res.data._id) || (t.topic === res.data.topic)
                ? { ...t, ...res.data }
                : t
            )
          );
        }

        setIsModalOpen(false);

        // Immediate background refresh of both topics and overall summary KPIs
        await fetchTopicData(false);

        setNotification({
          type: 'success',
          title: 'Practice Attempt Recorded',
          message: res.message || `Logged practice for "${modalTopic.topic}". Accuracy recalculated.`,
        });
        setTimeout(() => setNotification(null), 5000);
      } else {
        setModalError(res?.message || 'Failed to record practice session.');
      }
    } catch (err) {
      console.error('Practice submission error:', err);
      setModalError(
        err.response?.data?.message ||
        err.message ||
        'Failed to log practice session with the server.'
      );
    } finally {
      setIsSubmittingPractice(false);
    }
  };

  // Filtered and searched topics
  const displayedTopics = useMemo(() => {
    return topics.filter((item) => {
      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase();
      return (
        item.topic.toLowerCase().includes(query) ||
        (item.courseTitle && item.courseTitle.toLowerCase().includes(query))
      );
    });
  }, [topics, searchQuery]);

  // Derived courses for dropdown when courses collection is empty/offline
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

  // Color & Badge configuration helper
  const getStatusConfig = (status) => {
    switch (status) {
      case 'Mastered':
        return {
          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          bar: 'bg-emerald-500',
          icon: CheckCircle2,
          textColor: 'text-emerald-700',
        };
      case 'Strong':
        return {
          badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          bar: 'bg-indigo-600',
          icon: Award,
          textColor: 'text-indigo-700',
        };
      case 'On Track':
        return {
          badge: 'bg-amber-50 text-amber-700 border-amber-200',
          bar: 'bg-amber-500',
          icon: TrendingUp,
          textColor: 'text-amber-700',
        };
      case 'Needs Practice':
      default:
        return {
          badge: 'bg-rose-50 text-rose-700 border-rose-200',
          bar: 'bg-rose-500',
          icon: AlertCircle,
          textColor: 'text-rose-700',
        };
    }
  };

  if (loading) {
    return <LoadingSpinner message="Calculating topic-level mastery analytics..." />;
  }

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold mb-2 font-mono">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
            <span>Capacity Connect Differentiator</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Topic-Wise Learning Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Comprehension matrix tracking granular topic accuracy alongside lesson progress. Pinpoint domain strengths and remediate knowledge gaps.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => fetchTopicData(false)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl shadow-sm transition-all disabled:opacity-50"
            title="Refresh metrics from backend"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-indigo-600' : 'text-slate-500'}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            onClick={handleSeedDemoAnalytics}
            disabled={isSeeding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-xl transition-all disabled:opacity-50"
            title="Synchronize demo topic metrics"
          >
            <Database className="w-3.5 h-3.5 text-indigo-600" />
            <span>{isSeeding ? 'Syncing...' : 'Sync Curriculum Topics'}</span>
          </button>
        </div>
      </div>

      {/* Global Toast Notification */}
      {notification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl shadow-sm flex items-start justify-between gap-3 text-emerald-800 animate-fadeIn">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-emerald-900">{notification.title}</p>
              <p className="text-xs text-emerald-700 mt-0.5">{notification.message}</p>
            </div>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-emerald-500 hover:text-emerald-700 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Error Banner */}
      {error && <ErrorBanner message={error} onRetry={() => fetchTopicData(false)} />}

      {/* Summary KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Overall Mastery */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 font-mono uppercase tracking-wider">
              Overall Mastery
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {summary ? `${summary.overallMasteryScore}%` : '0%'}
            </span>
            <span className="text-xs font-semibold text-emerald-600 flex items-center">
              <ArrowUpRight className="w-3.5 h-3.5" />
              Weighted
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-2 rounded-full transition-all duration-700"
              style={{ width: `${summary?.overallMasteryScore || 0}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-mono">
            40% lesson progress + 60% quiz score
          </p>
        </div>

        {/* Card 2: Topics Completed */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 font-mono uppercase tracking-wider">
              Topics Mastered
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {summary?.completedTopics || 0}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              / {summary?.totalTopics || 0} topics
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-700"
              style={{
                width: `${summary?.totalTopics ? Math.round((summary.completedTopics / summary.totalTopics) * 100) : 0}%`,
              }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-mono">
            Full lesson syllabus completed
          </p>
        </div>

        {/* Card 3: Average Accuracy */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 font-mono uppercase tracking-wider">
              Assessment Accuracy
            </span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {summary ? `${summary.averageAccuracy}%` : '0%'}
            </span>
            <span className="text-xs text-slate-500 font-mono">
              ({summary?.totalQuestionsCorrect || 0}/{summary?.totalQuestionsAttempted || 0})
            </span>
          </div>
          <div className="mt-3 w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-sky-500 h-2 rounded-full transition-all duration-700"
              style={{ width: `${summary?.averageAccuracy || 0}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-mono">
            Evaluated strictly on backend
          </p>
        </div>

        {/* Card 4: Focus Areas */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 font-mono uppercase tracking-wider">
              Needs Practice
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 flex items-center justify-center text-rose-600">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-rose-600 tracking-tight">
              {summary?.focusAreasCount || 0}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              domains below 60%
            </span>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500 font-mono">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Study time: {summary?.totalStudyTimeMinutes || 0} mins</span>
          </div>
          <p className="text-[11px] text-rose-600/80 mt-2 font-medium">
            Requires targeted remediation
          </p>
        </div>
      </div>

      {/* Plain-English Automated Insights & Recommendations */}
      {summary?.insights && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Actionable Remediation Banner */}
          <div className="bg-amber-50/80 border border-amber-200/90 rounded-2xl p-5 flex items-start gap-4">
            <div className="p-2 bg-amber-100 rounded-xl text-amber-700 shrink-0 mt-0.5">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-900 font-mono">
                  Recommended Action
                </span>
                {summary.insights.focusArea && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-700 border border-rose-200">
                    {summary.insights.focusArea.accuracyPercentage}% Accuracy
                  </span>
                )}
              </div>
              <p className="text-xs text-amber-900 leading-relaxed">
                {summary.insights.recommendation}
              </p>
            </div>
          </div>

          {/* Key Strength Banner */}
          <div className="bg-emerald-50/80 border border-emerald-200/90 rounded-2xl p-5 flex items-start gap-4">
            <div className="p-2 bg-emerald-100 rounded-xl text-emerald-700 shrink-0 mt-0.5">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-900 font-mono">
                Key Strength
              </span>
              <p className="text-xs text-emerald-900 leading-relaxed">
                {summary.insights.topStrength}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Lightweight Visual Comparison Chart (Accuracy vs Lesson Completion) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                Topic Mastery Comparison & Gap Analysis
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Side-by-side comparison of quiz accuracy versus lesson syllabus completion
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-600 inline-block"></span>
              <span className="text-slate-600">Quiz Accuracy %</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-300 inline-block"></span>
              <span className="text-slate-600">Lesson Progress %</span>
            </div>
          </div>
        </div>

        {/* Visual Comparison Bars */}
        <div className="space-y-5">
          {displayedTopics.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              No topic records match the selected filter.
            </div>
          ) : (
            displayedTopics.map((item) => {
              const cfg = getStatusConfig(item.status);
              const StatusIcon = cfg.icon;

              return (
                <div key={item._id || item.topic} className="space-y-1.5 group">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">
                        {item.topic}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono">
                        ({item.courseTitle})
                      </span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border flex items-center gap-1 ${cfg.badge}`}>
                        <StatusIcon className="w-3 h-3" />
                        {item.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 font-mono text-xs">
                      <span className="text-indigo-600 font-bold">
                        {item.accuracyPercentage}% Quiz
                      </span>
                      <span className="text-slate-500">
                        {item.completionPercentage}% Complete
                      </span>
                      <button
                        onClick={() => handleOpenPracticeModal(item)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded"
                      >
                        <PlusCircle className="w-3 h-3" />
                        Log Practice
                      </button>
                    </div>
                  </div>

                  {/* Dual Bar Display */}
                  <div className="space-y-1">
                    {/* Quiz Accuracy Bar */}
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ${cfg.bar}`}
                        style={{ width: `${item.accuracyPercentage}%` }}
                        title={`Quiz Accuracy: ${item.accuracyPercentage}%`}
                      />
                    </div>
                    {/* Lesson Completion Bar */}
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-slate-400/80 transition-all duration-700"
                        style={{ width: `${item.completionPercentage}%` }}
                        title={`Lesson Completion: ${item.completionPercentage}%`}
                      />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search topic or course..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Course Select */}
          <div className="flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Courses</option>
              {availableCourses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {/* Status Select */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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

      {/* Topic Cards Detailed Matrix */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">
            Detailed Topic Performance ({displayedTopics.length} Domains)
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            Threshold: &gt;80% Strong &bull; &lt;50% Gap
          </span>
        </div>

        {displayedTopics.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
            <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">No topics match your query</p>
            <p className="text-xs text-slate-500 mt-1">Try clearing filters or syncing demo curriculum data.</p>
            <button
              onClick={() => {
                setSelectedCourse('all');
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="mt-4 px-3.5 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayedTopics.map((item) => {
              const cfg = getStatusConfig(item.status);
              const StatusIcon = cfg.icon;

              return (
                <div
                  key={item._id || item.topic}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold text-indigo-600 font-mono block">
                          {item.courseTitle}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                          {item.topic}
                        </h4>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-semibold border flex items-center gap-1 shrink-0 ${cfg.badge}`}>
                        <StatusIcon className="w-3 h-3" />
                        {item.status}
                      </span>
                    </div>

                    {/* Accuracy Section */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Quiz Assessment Accuracy</span>
                        <span className="font-bold text-slate-900 font-mono">
                          {item.accuracyPercentage}% ({item.questionsCorrect}/{item.questionsAttempted} correct)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${cfg.bar}`}
                          style={{ width: `${item.accuracyPercentage}%` }}
                        />
                      </div>
                    </div>

                    {/* Lesson Completion Section */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">Lesson Syllabus Completion</span>
                        <span className="font-bold text-slate-900 font-mono">
                          {item.completionPercentage}% ({item.completedLessons}/{item.totalLessons} lessons)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-slate-400 transition-all duration-700"
                          style={{ width: `${item.completionPercentage}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Metadata and Quick Action Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400 font-mono">
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.timeSpentMinutes || 0}m study
                      </span>
                      <span>&bull;</span>
                      <span>Mastery: {item.masteryScore}%</span>
                    </div>

                    <button
                      onClick={() => handleOpenPracticeModal(item)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Log Practice</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Log Practice Session Modal */}
      {isModalOpen && modalTopic && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Log Practice Assessment
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Record quiz answers to update topic mastery in real time
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <span className="text-slate-400 block font-mono">TARGET TOPIC</span>
              <span className="font-bold text-slate-900 text-sm">{modalTopic.topic}</span>
              <span className="text-slate-500 block mt-0.5">{modalTopic.courseTitle}</span>
            </div>

            {modalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {/* Live Projection Preview */}
            <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs space-y-1.5 font-mono">
              <div className="flex items-center justify-between text-slate-600">
                <span>Current Performance:</span>
                <span className="font-semibold">
                  {(modalTopic.questionsCorrect || 0)}/{(modalTopic.questionsAttempted || 0)} ({modalTopic.accuracyPercentage || 0}%)
                </span>
              </div>
              <div className="flex items-center justify-between text-indigo-700 font-bold border-t border-indigo-200/60 pt-1.5">
                <span>Projected Accuracy:</span>
                <span>
                  {(modalTopic.questionsCorrect || 0) + Number(questionsCorrect)}/
                  {(modalTopic.questionsAttempted || 0) + Number(questionsAttempted)} (
                  {((modalTopic.questionsAttempted || 0) + Number(questionsAttempted)) > 0
                    ? Math.round(
                        (((modalTopic.questionsCorrect || 0) + Number(questionsCorrect)) /
                          ((modalTopic.questionsAttempted || 0) + Number(questionsAttempted))) *
                          100
                      )
                    : 0}
                  %)
                </span>
              </div>
            </div>

            <form onSubmit={handleSubmitPractice} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Questions Attempted
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={questionsAttempted}
                  onChange={(e) => setQuestionsAttempted(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Questions Answered Correctly
                </label>
                <input
                  type="number"
                  min="0"
                  max={questionsAttempted}
                  value={questionsCorrect}
                  onChange={(e) => setQuestionsCorrect(Math.min(questionsAttempted, Math.max(0, Number(e.target.value))))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
                <span className="text-[11px] text-slate-400 mt-1 block font-mono">
                  Calculated accuracy: {questionsAttempted > 0 ? Math.round((questionsCorrect / questionsAttempted) * 100) : 0}%
                </span>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Study / Practice Time (Minutes)
                </label>
                <input
                  type="number"
                  min="1"
                  max="300"
                  value={timeSpentMinutes}
                  onChange={(e) => setTimeSpentMinutes(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPractice}
                  className="px-4 py-2 font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm shadow-indigo-600/30 transition-all disabled:opacity-50"
                >
                  {isSubmittingPractice ? 'Saving to Database...' : 'Save Practice Result'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
