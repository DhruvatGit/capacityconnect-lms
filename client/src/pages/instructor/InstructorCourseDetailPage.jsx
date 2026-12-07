import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Edit2,
  Save,
  X,
  FileText,
  ClipboardCheck,
  ChevronDown,
  ChevronRight,
  Layers,
  BookOpen,
  Video,
  ExternalLink,
  Trash2,
  CheckCircle2,
  PlusCircle,
} from 'lucide-react';
import {
  getCourseById,
  getQuizzes,
  getEnrollments,
  getMaterials,
  updateCourse,
  createQuiz,
} from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import StudyMaterialCard from '../../components/course/StudyMaterialCard';
import { extractCourseIdentifier } from '../../utils/materials';

// ─── helpers ─────────────────────────────────────────────────────────────────
const MAT_TYPES = [
  { value: 'lecture_notes', label: 'Lecture Notes' },
  { value: 'video', label: 'Video Lecture' },
  { value: 'slides', label: 'Slides / Deck' },
  { value: 'reading', label: 'Reading' },
  { value: 'reference_link', label: 'Reference Link' },
];

const emptyLesson = () => ({
  title: '',
  duration: '15 mins',
  topic: '',
  videoUrl: '',
  videoTitle: '',
  content: '',
  materialType: 'lecture_notes',
  resourceUrl: '',
  quizId: '',
  isCompleted: false,
});

const emptyModule = () => ({ title: '', order: 0, lessons: [emptyLesson()] });

const emptyQuestion = () => ({
  prompt: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  explanation: '',
});

function TopicBundleEditor({
  lesson,
  defaultEditing = false,
  courseIdentifier,
  quizzes,
  onQuizCreated,
  onSaveLesson,
  onDeleteLesson,
  onCancelNew,
}) {
  const [editing, setEditing] = useState(defaultEditing);
  const [form, setForm] = useState({ ...emptyLesson(), ...lesson });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [showQuizBuilder, setShowQuizBuilder] = useState(false);
  const [quizSaving, setQuizSaving] = useState(false);
  const [quizErr, setQuizErr] = useState('');
  const [quizDraft, setQuizDraft] = useState({
    title: '',
    passingScore: 70,
    questions: [emptyQuestion()],
  });

  useEffect(() => {
    if (!editing) {
      setForm({ ...emptyLesson(), ...lesson });
    }
  }, [lesson, editing]);

  const activeQuizId = editing ? form.quizId : lesson.quizId;
  const activeTopic = editing ? form.topic : lesson.topic;
  const matchedQuiz = quizzes.find(
    (q) =>
      (activeQuizId && String(q._id) === String(activeQuizId)) ||
      (activeTopic && q.topic && q.topic.toLowerCase() === activeTopic.toLowerCase())
  );

  const openQuizCreator = () => {
    setQuizErr('');
    setQuizDraft({
      title: `${form.title || lesson.title || 'Topic'} Quiz`,
      passingScore: 70,
      questions: [emptyQuestion()],
    });
    setShowQuizBuilder(true);
  };

  const handleCreateTopicQuiz = async () => {
    if (!quizDraft.title.trim()) {
      setQuizErr('Quiz title is required');
      return;
    }
    const validQuestions = quizDraft.questions
      .map((q) => ({
        prompt: (q.prompt || q.questionText || '').trim(),
        options: q.options.map((o) => o.trim()),
        correctOptionIndex: Number(q.correctOptionIndex) || 0,
        explanation: q.explanation.trim(),
      }))
      .filter((q) => q.prompt && q.options.every((o) => o.length > 0));

    if (validQuestions.length === 0) {
      setQuizErr('Add at least one complete question with all 4 options');
      return;
    }

    setQuizSaving(true);
    setQuizErr('');
    try {
      const res = await createQuiz({
        title: quizDraft.title.trim(),
        topic: (form.topic || form.title || 'General').trim(),
        courseId: courseIdentifier,
        passingScore: Number(quizDraft.passingScore) || 70,
        questions: validQuestions,
      });
      if (res?.success && res.data) {
        onQuizCreated(res.data);
        setForm((prev) => ({ ...prev, quizId: res.data._id }));
        setShowQuizBuilder(false);
      } else {
        setQuizErr(res?.message || 'Failed to create quiz');
      }
    } catch (e) {
      setQuizErr(e.response?.data?.message || e.message || 'Failed to create quiz');
    } finally {
      setQuizSaving(false);
    }
  };

  const handleSave = async () => {
    const trimmedTitle = (form.title || '').trim();
    if (!trimmedTitle) { setErr('Lesson title is required'); return; }
    setSaving(true);
    setErr('');
    try {
      await onSaveLesson({
        ...form,
        title: trimmedTitle,
        topic: (form.topic || '').trim() || 'General',
        duration: (form.duration || '').trim() || '15 mins',
      });
      if (!onCancelNew) {
        setEditing(false);
      }
    } catch (e) {
      setErr(e?.response?.data?.message || e.message || 'Failed to save lesson');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setErr('');
    if (onCancelNew) {
      onCancelNew();
      return;
    }
    setEditing(false);
    setForm({ ...emptyLesson(), ...lesson });
  };

  if (editing) {
    return (
      <div className="border border-emerald-300 bg-emerald-50/40 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-emerald-800">
            {onCancelNew ? 'New Topic' : `Edit Topic: ${form.title || 'New Lesson'}`}
          </span>
          <button type="button" onClick={handleCancelEdit} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
        {err && <p className="text-xs text-red-600 font-semibold">{err}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="font-semibold text-slate-700 block mb-1">Lesson / Topic Title *</label>
            <input
              autoFocus={Boolean(onCancelNew)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              value={form.title ?? ''}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. HTTP Request & Response Anatomy"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Topic Tag</label>
            <input
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              value={form.topic ?? ''}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              placeholder="e.g. Networking"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Duration</label>
            <input
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
              value={form.duration ?? ''}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              placeholder="e.g. 20 mins"
            />
          </div>
        </div>

        {/* Video Lecture */}
        <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-3 text-xs">
          <p className="font-bold text-slate-800 flex items-center gap-1.5"><Video className="w-3.5 h-3.5 text-sky-600" /> Video Lecture</p>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Video Title</label>
            <input
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400"
              value={form.videoTitle ?? ''}
              onChange={(e) => setForm({ ...form, videoTitle: e.target.value })}
              placeholder="e.g. Video Lecture: HTTP Deep Dive"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Video URL</label>
            <input
              type="url"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400"
              value={form.videoUrl ?? ''}
              onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              placeholder="https://youtube.com/watch?v=..."
            />
          </div>
        </div>

        {/* Notes / Study Material */}
        <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-3 text-xs">
          <p className="font-bold text-slate-800 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5 text-indigo-600" /> Topic Notes & Material</p>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Material Type</label>
            <select
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
              value={form.materialType ?? 'lecture_notes'}
              onChange={(e) => setForm({ ...form, materialType: e.target.value })}
            >
              {MAT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Notes / Summary Content</label>
            <textarea
              rows="3"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
              value={form.content ?? ''}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Key takeaways, lecture notes, or study instructions..."
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Resource URL (optional)</label>
            <input
              type="url"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
              value={form.resourceUrl ?? ''}
              onChange={(e) => setForm({ ...form, resourceUrl: e.target.value })}
              placeholder="https://docs.example.com/..."
            />
          </div>
        </div>

        {/* Topic Quiz */}
        <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" /> Topic Quiz
            </p>
            <button
              type="button"
              onClick={() => (showQuizBuilder ? setShowQuizBuilder(false) : openQuizCreator())}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold rounded-lg transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              {showQuizBuilder ? 'Close Quiz Form' : 'Create Topic Quiz'}
            </button>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Link Existing Quiz</label>
            <select
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
              value={form.quizId || ''}
              onChange={(e) => setForm({ ...form, quizId: e.target.value })}
            >
              <option value="">-- Auto-match by topic or select quiz --</option>
              {quizzes.map((q) => (
                <option key={q._id} value={q._id}>
                  {q.title} ({q.topic || 'General'} · {q.questions?.length || 0} Qs)
                </option>
              ))}
            </select>
          </div>

          {matchedQuiz && !showQuizBuilder && (
            <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg">
              <p className="text-emerald-800 font-semibold">{matchedQuiz.title}</p>
              <p className="text-emerald-600 text-[11px]">
                {matchedQuiz.questions?.length || 0} questions · Pass: {matchedQuiz.passingScore}%
              </p>
            </div>
          )}

          {showQuizBuilder && (
            <div className="p-3 bg-slate-50 border border-emerald-200 rounded-xl space-y-3">
              {quizErr && <p className="text-xs text-rose-600 font-semibold">{quizErr}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-1">Quiz Title *</label>
                  <input
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    value={quizDraft.title}
                    onChange={(e) => setQuizDraft({ ...quizDraft, title: e.target.value })}
                    placeholder="e.g. HTTP Fundamentals Check"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Pass Score (%)</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-400"
                    value={quizDraft.passingScore}
                    onChange={(e) => setQuizDraft({ ...quizDraft, passingScore: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                {quizDraft.questions.map((q, qIdx) => (
                  <div key={qIdx} className="p-2.5 bg-white border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Question {qIdx + 1}</span>
                      {quizDraft.questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setQuizDraft((prev) => ({
                              ...prev,
                              questions: prev.questions.filter((_, i) => i !== qIdx),
                            }))
                          }
                          className="text-rose-600 hover:underline text-[11px]"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                      placeholder="Question prompt..."
                      value={q.prompt}
                      onChange={(e) => {
                        const next = [...quizDraft.questions];
                        next[qIdx] = { ...next[qIdx], prompt: e.target.value };
                        setQuizDraft({ ...quizDraft, questions: next });
                      }}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name={`correct-${lesson._id || lesson.title}-${qIdx}`}
                            checked={Number(q.correctOptionIndex) === oIdx}
                            onChange={() => {
                              const next = [...quizDraft.questions];
                              next[qIdx] = { ...next[qIdx], correctOptionIndex: oIdx };
                              setQuizDraft({ ...quizDraft, questions: next });
                            }}
                            title="Mark as correct answer"
                          />
                          <input
                            className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded"
                            placeholder={`Option ${oIdx + 1}`}
                            value={opt}
                            onChange={(e) => {
                              const next = [...quizDraft.questions];
                              const opts = [...next[qIdx].options];
                              opts[oIdx] = e.target.value;
                              next[qIdx] = { ...next[qIdx], options: opts };
                              setQuizDraft({ ...quizDraft, questions: next });
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setQuizDraft((prev) => ({ ...prev, questions: [...prev.questions, emptyQuestion()] }))
                  }
                  className="px-2.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg"
                >
                  + Add Question
                </button>
                <button
                  type="button"
                  disabled={quizSaving}
                  onClick={handleCreateTopicQuiz}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg disabled:opacity-50"
                >
                  {quizSaving ? 'Creating Quiz...' : 'Save & Link Quiz'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Lesson'}
          </button>
          <button
            type="button"
            onClick={handleCancelEdit}
            className="px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            Cancel
          </button>
          {!onCancelNew && onDeleteLesson && (
            <button
              type="button"
              onClick={onDeleteLesson}
              className="ml-auto inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          )}
        </div>
      </div>
    );
  }

  // Compact display mode
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Lesson header */}
      <div className="px-5 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${lesson.isCompleted ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          <div className="min-w-0">
            <span className="text-xs font-bold text-slate-900 block truncate">{lesson.title}</span>
            <div className="flex items-center gap-2 mt-0.5">
              {lesson.topic && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-50 text-indigo-700">{lesson.topic}</span>
              )}
              <span className="text-[11px] font-mono text-slate-400">{lesson.duration}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {lesson.videoUrl && <Video className="w-3.5 h-3.5 text-sky-500" title="Has video" />}
          {lesson.content && <FileText className="w-3.5 h-3.5 text-indigo-500" title="Has notes" />}
          {matchedQuiz && <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" title="Has quiz" />}
          <button
            onClick={() => setEditing(true)}
            className="ml-1 p-1.5 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
            title="Edit this topic"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline bundle preview */}
      {(lesson.videoUrl || lesson.content || matchedQuiz) && (
        <div className="border-t border-slate-100 px-5 py-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {lesson.videoUrl ? (
            <a href={lesson.videoUrl} target="_blank" rel="noopener noreferrer"
               className="flex items-center gap-2 text-[11px] text-sky-700 font-semibold hover:text-sky-900 group">
              <Video className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">{lesson.videoTitle || 'Watch Video'}</span>
              <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100" />
            </a>
          ) : (
            <span className="text-[11px] text-slate-300 italic">No video</span>
          )}
          {lesson.content ? (
            <span className="text-[11px] text-indigo-700 flex items-center gap-1.5 font-medium truncate">
              <FileText className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
              <span className="truncate">{lesson.content.slice(0, 55)}{lesson.content.length > 55 ? '...' : ''}</span>
            </span>
          ) : (
            <span className="text-[11px] text-slate-300 italic">No notes</span>
          )}
          {matchedQuiz ? (
            <span className="text-[11px] text-emerald-700 flex items-center gap-1.5 font-semibold">
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
              {matchedQuiz.title.slice(0, 32)}{matchedQuiz.title.length > 32 ? '...' : ''}
            </span>
          ) : (
            <span className="text-[11px] text-slate-300 italic">No quiz linked</span>
          )}
        </div>
      )}
    </div>
  );
}

function AddModulePanel({ courseId, courseIdentifier, courseTitle, onAdded }) {
  const [open, setOpen] = useState(false);
  const [moduleTitle, setModuleTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleAdd = async () => {
    if (!moduleTitle.trim()) { setErr('Module title is required'); return; }
    setSaving(true);
    setErr('');
    try {
      await onAdded(moduleTitle.trim());
      setModuleTitle('');
      setOpen(false);
    } catch (e) {
      setErr(e.message || 'Failed to add module');
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full py-3 border-2 border-dashed border-slate-200 hover:border-emerald-400 text-xs font-semibold text-slate-500 hover:text-emerald-700 rounded-xl transition-colors flex items-center justify-center gap-2"
      >
        <PlusCircle className="w-4 h-4" /> Add New Module
      </button>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-emerald-300 p-4 space-y-3">
      <p className="text-xs font-bold text-slate-900">New Module</p>
      {err && <p className="text-xs text-red-600">{err}</p>}
      <input
        autoFocus
        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
        value={moduleTitle}
        onChange={(e) => setModuleTitle(e.target.value)}
        placeholder="e.g. Module 4: Security & Authentication"
        onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
      />
      <div className="flex gap-2">
        <button type="button" onClick={handleAdd} disabled={saving}
          className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg disabled:opacity-50">
          {saving ? 'Adding...' : 'Add Module'}
        </button>
        <button type="button" onClick={() => { setOpen(false); setModuleTitle(''); setErr(''); }}
          className="px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg">
          Cancel
        </button>
      </div>
    </div>
  );
}

export default function InstructorCourseDetailPage({ onEditCourse, coursesVersion = 0 }) {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quizzes, setQuizzes] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [openModules, setOpenModules] = useState({});
  const [addingLessonModuleIdx, setAddingLessonModuleIdx] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  const fetchCourseWorkspace = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getCourseById(id);
      if (res?.success && res.data) {
        const loaded = res.data;
        setCourse(loaded);
        const initialOpen = {};
        (loaded.modules || []).forEach((_, idx) => { initialOpen[idx] = true; });
        setOpenModules(initialOpen);

        const cid = extractCourseIdentifier(loaded) || id;
        const [qRes, enrRes, matRes] = await Promise.all([
          getQuizzes({ courseId: cid }).catch(() => ({ success: false })),
          getEnrollments({ courseId: cid }).catch(() => ({ success: false })),
          getMaterials({ courseId: cid }).catch(() => ({ success: false })),
        ]);
        if (qRes?.success) setQuizzes(Array.isArray(qRes.data) ? qRes.data : []);
        if (enrRes?.success) setEnrollments(Array.isArray(enrRes.data) ? enrRes.data : []);
        if (matRes?.success) setMaterials(Array.isArray(matRes.data) ? matRes.data : []);
      } else {
        setError('Course not found');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load course workspace');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchCourseWorkspace(); }, [fetchCourseWorkspace, coursesVersion]);

  const persistModules = async (newModules) => {
    setSaving(true);
    setSaveMsg('');
    try {
      const res = await updateCourse(id, { modules: newModules });
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to save changes');
      }
      setCourse((prev) => ({
        ...prev,
        ...(res.data || {}),
        modules: res.data?.modules || newModules,
      }));
      setSaveMsg('Saved');
      setTimeout(() => setSaveMsg(''), 2000);
      return res;
    } catch (e) {
      const msg = e?.response?.data?.message || e.message || 'Error saving';
      setSaveMsg(msg);
      throw new Error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateLesson = (mIdx, lIdx, updatedLesson) => {
    const newModules = (course.modules || []).map((m, mi) =>
      mi !== mIdx ? m : {
        ...m,
        lessons: (m.lessons || []).map((l, li) => (li === lIdx ? { ...l, ...updatedLesson } : l)),
      }
    );
    return persistModules(newModules);
  };

  const handleDeleteLesson = (mIdx, lIdx) => {
    const newModules = (course.modules || []).map((m, mi) =>
      mi !== mIdx ? m : { ...m, lessons: (m.lessons || []).filter((_, li) => li !== lIdx) }
    );
    return persistModules(newModules);
  };

  const handleAddLesson = async (mIdx, newLesson) => {
    const newModules = (course.modules || []).map((m, mi) =>
      mi !== mIdx ? m : { ...m, lessons: [...(m.lessons || []), newLesson] }
    );
    await persistModules(newModules);
    setAddingLessonModuleIdx(null);
  };

  const handleAddModule = async (title) => {
    const newIdx = (course.modules || []).length;
    const newMod = {
      title: title.trim(),
      order: newIdx + 1,
      lessons: [],
    };
    const newModules = [...(course.modules || []), newMod];
    await persistModules(newModules);
    setOpenModules((prev) => ({ ...prev, [newIdx]: true }));
    setAddingLessonModuleIdx(newIdx);
  };

  const handleDeleteModule = async (mIdx) => {
    const targetMod = (course.modules || [])[mIdx];
    if (!targetMod) return;

    const lessonCount = (targetMod.lessons || []).length;
    const confirmText =
      lessonCount > 0
        ? `Delete "${targetMod.title}" and its ${lessonCount} topic${lessonCount !== 1 ? 's' : ''}? This cannot be undone.`
        : `Delete module "${targetMod.title}"? This cannot be undone.`;

    if (!window.confirm(confirmText)) return;

    const newModules = (course.modules || [])
      .filter((_, mi) => mi !== mIdx)
      .map((m, idx) => ({ ...m, order: idx + 1 }));

    try {
      await persistModules(newModules);
      setOpenModules((prev) => {
        const next = {};
        Object.entries(prev).forEach(([k, v]) => {
          const idx = Number(k);
          if (idx < mIdx) next[idx] = v;
          else if (idx > mIdx) next[idx - 1] = v;
        });
        return next;
      });
      setAddingLessonModuleIdx((prev) => {
        if (prev === null) return null;
        if (prev === mIdx) return null;
        return prev > mIdx ? prev - 1 : prev;
      });
    } catch {
      // Error feedback is already displayed via persistModules / saveMsg
    }
  };

  const toggleModule = (idx) => setOpenModules((prev) => ({ ...prev, [idx]: !prev[idx] }));

  if (loading) return <LoadingSpinner message="Loading course workspace..." />;

  if (error || !course) {
    return (
      <div className="space-y-4">
        <Link to="/instructor/courses" className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 hover:text-emerald-900">
          <ArrowLeft className="w-4 h-4" /> Back to Manage Courses
        </Link>
        <ErrorBanner message={error || 'Course not found'} onRetry={fetchCourseWorkspace} />
      </div>
    );
  }

  const { title, description, category, instructor, level, duration, modules = [] } = course;
  const courseIdentifier = extractCourseIdentifier(course) || id;
  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons ? m.lessons.length : 0), 0);
  const lessonVideoUrls = new Set(
    modules.flatMap((m) => (m.lessons || []).map((l) => l.videoUrl).filter(Boolean))
  );
  const totalVideos =
    lessonVideoUrls.size +
    materials.filter((m) => m.type === 'video' && (!m.resourceUrl || !lessonVideoUrls.has(m.resourceUrl))).length;

  return (
    <div className="space-y-8 animate-fadeIn max-w-6xl mx-auto pb-12">
      {/* Back Navigation */}
      <Link to="/instructor/courses" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-emerald-700 transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Manage Courses
      </Link>

      {/* Course Management Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-3">
        <div className="lg:col-span-2 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
                Instructor Management View
              </span>
              <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">{category}</span>
              <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-full">{level} Level</span>
              <span className="px-2.5 py-0.5 text-xs font-mono font-medium text-slate-500">{duration}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-3">{title}</h1>
            <p className="text-slate-600 text-sm leading-relaxed mb-6">{description}</p>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-emerald-600 text-white font-semibold text-xs flex items-center justify-center">
                {instructor ? instructor.charAt(0) : 'I'}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900">{instructor}</p>
                <p className="text-[11px] text-slate-500">Course Owner / Instructor</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const nextPub = !(course.isPublished !== false);
                  try {
                    const res = await updateCourse(id, { isPublished: nextPub });
                    if (res?.success) {
                      setCourse((prev) => ({ ...prev, isPublished: nextPub }));
                      setSaveMsg(nextPub ? 'Published' : 'Set to Draft');
                      setTimeout(() => setSaveMsg(''), 2000);
                    } else {
                      setSaveMsg(res?.message || 'Failed to update status');
                    }
                  } catch (err) {
                    setSaveMsg(err.response?.data?.message || err.message || 'Failed to update status');
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                  course.isPublished !== false
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                }`}
              >
                {course.isPublished !== false ? 'Published' : 'Draft (Click to Publish)'}
              </button>
              {onEditCourse && (
                <button type="button" onClick={() => onEditCourse(course)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors">
                  <Edit2 className="w-3.5 h-3.5" /> Edit Course
                </button>
              )}
              <Link to={`/instructor/materials?courseId=${courseIdentifier}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors">
                <FileText className="w-3.5 h-3.5" /> Add Materials
              </Link>
              <Link to="/instructor/quizzes"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors">
                <ClipboardCheck className="w-3.5 h-3.5" /> Quiz Builder
              </Link>
            </div>
          </div>
        </div>

        {/* Instructor Metrics Sidebar */}
        <div className="bg-slate-50 p-6 sm:p-8 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col justify-start">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Course Content Summary</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-white rounded-xl border border-slate-200">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">Modules</span>
              <span className="text-xl font-bold text-slate-900 flex items-center gap-1.5 mt-1">
                <Layers className="w-4 h-4 text-slate-400" /> {modules.length}
              </span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-slate-200">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">Lessons</span>
              <span className="text-xl font-bold text-slate-900 flex items-center gap-1.5 mt-1">
                <BookOpen className="w-4 h-4 text-slate-400" /> {totalLessons}
              </span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-slate-200">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">Quizzes</span>
              <span className="text-xl font-bold text-sky-700 flex items-center gap-1.5 mt-1">
                <ClipboardCheck className="w-4 h-4 text-sky-500" /> {quizzes.length}
              </span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-slate-200">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">Videos</span>
              <span className="text-xl font-bold text-slate-900 flex items-center gap-1.5 mt-1">
                <Video className="w-4 h-4 text-slate-400" />
                {totalVideos}
              </span>
            </div>
            <div className="col-span-2 p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Study Materials</span>
              <span className="text-lg font-bold text-emerald-700 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-500" /> {materials.length}
              </span>
            </div>
          </div>
          {saveMsg && (
            <div className={`mt-4 text-xs font-semibold flex items-center gap-1.5 ${saveMsg === 'Saved' ? 'text-emerald-700' : 'text-rose-600'}`}>
              {saveMsg === 'Saved' && <CheckCircle2 className="w-4 h-4" />}
              {saveMsg}
            </div>
          )}
        </div>
      </div>

      {/* Syllabus Modules — bundled topic editor */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Syllabus Modules & Topics</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Each topic bundles its video lecture, notes, and linked quiz. Click <Edit2 className="w-3 h-3 inline text-emerald-600" /> to edit.
            </p>
          </div>
          {saving && <span className="text-xs text-slate-400 font-mono animate-pulse">Saving...</span>}
        </div>

        {modules.length === 0 ? (
          <div className="p-8 text-center bg-white border border-slate-200 rounded-xl text-slate-500 text-xs">
            No modules configured yet. Add a module below.
          </div>
        ) : (
          <div className="space-y-3">
            {modules.map((module, mIdx) => {
              const isOpen = openModules[mIdx] !== false;
              const moduleLessons = module.lessons || [];

              return (
                <div key={module._id || mIdx} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between hover:bg-slate-50/70 transition-colors pr-4">
                    <button
                      type="button"
                      onClick={() => toggleModule(mIdx)}
                      className="flex-1 px-5 py-4 flex items-center justify-between text-left"
                    >
                      <div className="flex items-center gap-3">
                        {isOpen ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{module.title}</h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {moduleLessons.length} topic{moduleLessons.length !== 1 ? 's' : ''} ·{' '}
                            {moduleLessons.filter((l) => l.videoUrl).length} videos ·{' '}
                            {moduleLessons.filter((l) =>
                              quizzes.some(
                                (q) =>
                                  (l.quizId && String(q._id) === String(l.quizId)) ||
                                  (l.topic && q.topic && q.topic.toLowerCase() === l.topic.toLowerCase())
                              )
                            ).length} quizzes
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-medium text-slate-400">Module {mIdx + 1}</span>
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteModule(mIdx);
                      }}
                      className="ml-2 p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50"
                      title={`Delete ${module.title}`}
                      aria-label={`Delete ${module.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 space-y-2.5 border-t border-slate-100">
                      {moduleLessons.map((lesson, lIdx) => (
                        <TopicBundleEditor
                          key={lesson._id || lIdx}
                          lesson={lesson}
                          courseIdentifier={courseIdentifier}
                          quizzes={quizzes}
                          onQuizCreated={(created) => setQuizzes((prev) => [created, ...prev])}
                          onSaveLesson={(updated) => handleUpdateLesson(mIdx, lIdx, updated)}
                          onDeleteLesson={() => handleDeleteLesson(mIdx, lIdx)}
                        />
                      ))}
                      {addingLessonModuleIdx === mIdx ? (
                        <TopicBundleEditor
                          key={`new-lesson-${mIdx}`}
                          lesson={emptyLesson()}
                          defaultEditing
                          courseIdentifier={courseIdentifier}
                          quizzes={quizzes}
                          onQuizCreated={(created) => setQuizzes((prev) => [created, ...prev])}
                          onSaveLesson={(newLesson) => handleAddLesson(mIdx, newLesson)}
                          onCancelNew={() => setAddingLessonModuleIdx(null)}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAddingLessonModuleIdx(mIdx)}
                          className="w-full py-2.5 border border-dashed border-slate-200 hover:border-emerald-400 text-[11px] font-semibold text-slate-400 hover:text-emerald-700 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Topic to this Module
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <AddModulePanel
          courseId={id}
          courseIdentifier={courseIdentifier}
          courseTitle={title}
          onAdded={handleAddModule}
        />
      </section>

      {/* Course Study Materials */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Course Study Materials ({materials.length})</h2>
            <p className="text-xs text-slate-500">Uploaded PDFs, documents, notes, and video links attached to this course.</p>
          </div>
          <Link
            to={`/instructor/materials?courseId=${courseIdentifier}`}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            + Upload / Manage Materials
          </Link>
        </div>
        {materials.length === 0 ? (
          <div className="p-6 text-center bg-white border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
            No standalone materials attached yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {materials.map((m) => (
              <StudyMaterialCard key={m._id} material={m} accentColor="emerald" />
            ))}
          </div>
        )}
      </section>

      {/* Assigned Learners & Completion Progress */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">
            Assigned Learners &amp; Lesson Completion ({enrollments.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor enrolled learners&apos; syllabus progress for this course.
          </p>
        </div>
        {enrollments.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No learners enrolled in this course yet. Organization admins can enroll learners in Users &amp; Enrollments.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono uppercase text-[11px] border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Lessons Completed</th>
                  <th className="px-5 py-3">Completion %</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enrollments.map((enr) => (
                  <tr key={enr._id}>
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {enr.learnerName}
                      <span className="block text-[11px] font-normal text-slate-500">{enr.learnerEmail}</span>
                    </td>
                    <td className="px-5 py-3 font-mono">
                      {enr.completedLessonsCount} / {enr.totalLessonsCount}
                    </td>
                    <td className="px-5 py-3 font-mono font-bold text-emerald-700">
                      {enr.progressPercentage}%
                    </td>
                    <td className="px-5 py-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {enr.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
