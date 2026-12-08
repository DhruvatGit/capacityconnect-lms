import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  CheckCircle2,
  Upload,
  X,
  FileText,
} from 'lucide-react';
import {
  getMaterials,
  createMaterial,
  createMaterialUploadUrl,
  deleteMaterial,
} from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';
import StudyMaterialCard from '../../components/course/StudyMaterialCard';
import {
  extractCourseIdentifier,
  doesMaterialMatchCourse,
} from '../../utils/materials';

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export default function InstructorMaterialsPage({ courses = [] }) {
  const [searchParams] = useSearchParams();
  const preselectedCourseId = searchParams.get('courseId') || '';
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);

  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [filterCourseId, setFilterCourseId] = useState(
    () => preselectedCourseId || 'all'
  );
const [form, setForm] = useState(() => ({
  title: '',
  courseId:
    preselectedCourseId ||
    (courses.length > 0 ? extractCourseIdentifier(courses[0]) : ''),
  topic: '',
  type: 'lecture_notes',
  content: '',
  resourceUrl: '',
  durationMinutes: 15,
  fileName: '',
  mimeType: '',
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
        const preselectedMatch = preselectedCourseId
          ? courses.find((c) => extractCourseIdentifier(c) === String(preselectedCourseId))
          : null;
        setForm((prev) => ({
          ...prev,
          courseId: preselectedMatch
            ? extractCourseIdentifier(preselectedMatch)
            : extractCourseIdentifier(courses[0]),
        }));
      }
    }
  }, [courses, form.courseId, preselectedCourseId]);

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

  const handleFileChange = (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (file.size > 10 * 1024 * 1024) {
    setError('File size cannot exceed 10 MB.');
    e.target.value = '';
    return;
  }

  setSelectedFile(file);

  const isPdf = file.name.toLowerCase().endsWith('.pdf');

  setForm((prev) => ({
    ...prev,
    fileName: file.name,
    mimeType: file.type || 'application/octet-stream',
    type: isPdf ? 'pdf' : 'document',
    title: prev.title || file.name.replace(/\.[^/.]+$/, ''),
  }));

  setError('');
};
  const clearSelectedFile = () => {
  setSelectedFile(null);

  setForm((prev) => ({
    ...prev,
    fileName: '',
    mimeType: '',
  }));

  if (fileInputRef.current) {
    fileInputRef.current.value = '';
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

    let blobPathname = '';
    let fileData = '';
    let resolvedMimeType = form.mimeType;

    // Step 1: Upload selected file to private Vercel Blob when available,
    // or fall back to local upload payload in local development without Blob credentials.
    if (selectedFile) {
      const uploadResponse = await createMaterialUploadUrl({
        courseId: form.courseId,
        fileName: selectedFile.name,
        fileSize: selectedFile.size,
      });

      if (!uploadResponse?.success || !uploadResponse.data) {
        throw new Error(
          uploadResponse?.message || 'Failed to prepare file upload.'
        );
      }

      const { storage, uploadUrl, pathname, mimeType } = uploadResponse.data;
      if (mimeType) {
        resolvedMimeType = mimeType;
      }

      if (storage === 'local' || !uploadUrl) {
        fileData = await readFileAsDataUrl(selectedFile);
      } else {
        const uploadResult = await fetch(uploadUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': resolvedMimeType || 'application/octet-stream',
          },
          body: selectedFile,
        });

        if (!uploadResult.ok) {
          let errDetail = '';
          try {
            const errBody = await uploadResult.text();
            if (errBody) {
              const parsed = JSON.parse(errBody);
              errDetail = parsed?.error?.message || parsed?.message || '';
            }
          } catch {
            // Ignore non-JSON error responses from storage
          }
          throw new Error(
            errDetail || 'File upload to secure storage failed.'
          );
        }

        blobPathname = pathname;
      }
    }

    // Step 2: Save material details in MongoDB
    const res = await createMaterial({
      ...form,
      mimeType: resolvedMimeType,
      blobPathname,
      fileData,
      courseTitle: selectedCourse
        ? selectedCourse.title
        : 'Course Curriculum',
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
        fileName: '',
        mimeType: '',
      }));

      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      await fetchMaterials();
      setTimeout(() => setSuccessMsg(''), 5000);
    }
  } catch (err) {
    setError(
      err.response?.data?.message ||
      err.message ||
      'Failed to add study material'
    );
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
          Study Materials &amp; File Uploads
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Upload PDFs/documents, lecture notes, videos, and reference links to your assigned courses. Enrolled learners can read and download these materials inside Course Detail.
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
                {courses.length === 0 && <option value="">No assigned courses</option>}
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
                  <option value="pdf">PDF Document</option>
                  <option value="document">Document</option>
                  <option value="video">Video Lecture</option>
                  <option value="slides">Slides / Deck</option>
                  <option value="reading">Reading</option>
                  <option value="reference_link">Reference Link</option>
                </select>
              </div>
            </div>

            {/* File Upload Input */}
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Upload PDF or Document (Optional, max 10 MB)
              </label>
              <div className="border border-dashed border-slate-300 rounded-xl p-3 bg-slate-50/70">
                {form.fileName ? (
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono text-emerald-700 truncate">
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      {form.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      className="text-slate-400 hover:text-rose-600 p-0.5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <label className="flex items-center justify-center gap-2 cursor-pointer text-slate-600 hover:text-emerald-700 py-1">
                    <Upload className="w-4 h-4" />
                    <span className="font-medium">Choose PDF, DOCX, PPTX, TXT, MD...</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.md,.ppt,.pptx,.csv,.png,.jpg,.jpeg"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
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
                  Resource / Video URL (Optional)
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
              disabled={submitting || courses.length === 0}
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
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-xs text-slate-500">
              No study materials uploaded for this selection yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {displayedMaterials.map((mat) => (
                <StudyMaterialCard
                  key={mat._id || mat.id}
                  material={mat}
                  accentColor="emerald"
                  showCourseTitle
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
