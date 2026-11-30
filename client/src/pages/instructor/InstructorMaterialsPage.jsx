import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { getMaterials, createMaterial, deleteMaterial } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import {
  getMaterialTypeMeta,
  extractCourseIdentifier,
  doesMaterialMatchCourse,
  getSafeResourceUrl,
} from '../../utils/materials';

export default function InstructorMaterialsPage({ courses = [] }) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('all');

  const [form, setForm] = useState(() => ({
    title: '',
    courseId: courses.length > 0 ? extractCourseIdentifier(courses[0]) : '',
    topic: '',
    type: 'lecture_notes',
    content: '',
    resourceUrl: '',
    durationMinutes: 15,
  }));

  useEffect(() => {
    fetchMaterials();
  }, []);

  useEffect(() => {
    if (courses.length > 0) {
      const hasMatchingCourse = courses.some(
        (c) => extractCourseIdentifier(c) === String(form.courseId)
      );
      if (!form.courseId || !hasMatchingCourse) {
        setForm((prev) => ({
          ...prev,
          courseId: extractCourseIdentifier(courses[0]),
        }));
      }
    }
  }, [courses, form.courseId]);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getMaterials();
      if (res?.success) {
        setMaterials(res.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load study materials');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!form.title.trim() || !form.courseId || !form.topic.trim()) {
      setError('Please provide a material title, course, and topic tag.');
      return;
    }

    const selectedCourse = courses.find(
      (c) => extractCourseIdentifier(c) === String(form.courseId)
    );

    try {
      setSubmitting(true);
      const res = await createMaterial({
        ...form,
        courseTitle: selectedCourse ? selectedCourse.title : 'Course Curriculum',
      });
      if (res?.success) {
        setSuccessMsg(`Added "${res.data.title}" to ${res.data.courseTitle}.`);
        setForm((prev) => ({
          ...prev,
          title: '',
          topic: '',
          content: '',
          resourceUrl: '',
          durationMinutes: 15,
        }));
        await fetchMaterials();
        setTimeout(() => setSuccessMsg(''), 5000);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to add study material');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await deleteMaterial(id);
      if (res?.success) {
        setMaterials((prev) => prev.filter((m) => String(m._id) !== String(id)));
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete material');
    }
  };

  const selectedFilterCourse =
    filterCourseId === 'all'
      ? null
      : courses.find((c) => extractCourseIdentifier(c) === String(filterCourseId));

  const displayedMaterials = materials.filter((m) =>
    filterCourseId === 'all'
      ? true
      : doesMaterialMatchCourse(m, selectedFilterCourse, filterCourseId)
  );

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Study Materials & Lectures
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Attach lecture notes, videos, slides, and reference links to courses and topics. Learners see these immediately inside the Course Detail view.
        </p>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{successMsg}</span>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={fetchMaterials} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add Study Material Form */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Plus className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Attach New Study Material</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Course</label>
              <select
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              >
                {courses.length === 0 && <option value="">Loading courses...</option>}
                {courses.map((c) => {
                  const cid = extractCourseIdentifier(c);
                  return (
                    <option key={cid} value={cid}>
                      {c.title}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">Material Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. REST API Error Handling Guide"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Topic Tag</label>
                <input
                  type="text"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  placeholder="e.g. Express Routing"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Material Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="lecture_notes">Lecture Notes</option>
                  <option value="video">Video Lecture</option>
                  <option value="slides">Slides / Deck</option>
                  <option value="reading">Reading</option>
                  <option value="reference_link">Reference Link</option>
                </select>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Notes / Summary Content
              </label>
              <textarea
                rows="3"
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Key takeaways, lecture notes, or study instructions..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="font-semibold text-slate-700 block mb-1">
                  Resource URL (Optional)
                </label>
                <input
                  type="url"
                  value={form.resourceUrl}
                  onChange={(e) => setForm({ ...form, resourceUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mins</label>
                <input
                  type="number"
                  min="1"
                  max="180"
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50"
            >
              {submitting ? 'Publishing Material...' : 'Publish Study Material'}
            </button>
          </form>
        </div>

        {/* Attached Materials List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-800">
              Published Materials ({displayedMaterials.length})
            </span>
            <select
              value={filterCourseId}
              onChange={(e) => setFilterCourseId(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700"
            >
              <option value="all">All Courses</option>
              {courses.map((c) => {
                const cid = extractCourseIdentifier(c);
                return (
                  <option key={cid} value={cid}>
                    {c.title}
                  </option>
                );
              })}
            </select>
          </div>

          {loading ? (
            <LoadingSpinner message="Loading study materials..." />
          ) : displayedMaterials.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">No study materials yet</p>
              <p className="text-xs text-slate-500 mt-1">Use the form on the left to attach lecture notes or links.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedMaterials.map((mat) => {
                const meta = getMaterialTypeMeta(mat.type);
                const Icon = meta.icon;
                const safeResourceUrl = getSafeResourceUrl(mat.resourceUrl);
                const notesText = mat.content || mat.summary || mat.notes;
                return (
                  <div
                    key={mat._id || mat.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${meta.badge}`}>
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </span>
                          <span className="text-[11px] font-mono text-indigo-600 font-semibold">
                            Topic: {mat.topic}
                          </span>
                          <span className="text-[11px] text-slate-400">&bull; {mat.courseTitle}</span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">{mat.title}</h3>
                      </div>

                      <button
                        onClick={() => handleDelete(mat._id || mat.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Remove material"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {notesText && (
                      <p className="text-xs text-slate-600 leading-relaxed">{notesText}</p>
                    )}

                    <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400 font-mono border-t border-slate-100">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {mat.durationMinutes || 15} mins read/watch
                      </span>
                      {safeResourceUrl && (
                        <a
                          href={safeResourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold"
                        >
                          <span>Open Resource</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
