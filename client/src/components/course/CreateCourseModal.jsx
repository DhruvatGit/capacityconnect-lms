import React, { useState, useEffect } from 'react';
import { X, Plus, Edit2, Loader2 } from 'lucide-react';
import { createCourse, updateCourse, getUsers } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function CreateCourseModal({
  isOpen,
  onClose,
  onCourseSaved,
  courseToEdit = null,
}) {
  const { user, isAdmin } = useAuth();
  const isEditing = Boolean(courseToEdit && courseToEdit._id);

  const [instructors, setInstructors] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'Engineering',
    instructor: user?.name || '',
    instructorId: '',
    level: 'Beginner',
    duration: '4 weeks',
    thumbnailUrl: '',
    isPublished: true,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && isAdmin) {
      getUsers({ role: 'instructor' })
        .then((res) => {
          if (res?.success) setInstructors((res.data || []).filter((u) => u.isActive));
        })
        .catch(() => {});
    }
  }, [isOpen, isAdmin]);

  useEffect(() => {
    if (courseToEdit) {
      const existingInstId =
        courseToEdit.instructorId?._id || courseToEdit.instructorId || '';
      setFormData({
        title: courseToEdit.title || '',
        description: courseToEdit.description || '',
        category: courseToEdit.category || 'Engineering',
        instructor: courseToEdit.instructor || user?.name || '',
        instructorId: String(existingInstId),
        level: courseToEdit.level || 'Beginner',
        duration: courseToEdit.duration || '4 weeks',
        thumbnailUrl: courseToEdit.thumbnailUrl || '',
        isPublished: courseToEdit.isPublished !== false,
      });
    } else {
      setFormData({
        title: '',
        description: '',
        category: 'Engineering',
        instructor: user?.name || '',
        instructorId: '',
        level: 'Beginner',
        duration: '4 weeks',
        thumbnailUrl: '',
        isPublished: true,
      });
    }
    setError('');
  }, [courseToEdit, isOpen, user?.name]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError('Course title is required');
      return;
    }
    if (!formData.description.trim()) {
      setError('Course description is required');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const payload = {
        title: formData.title,
        description: formData.description,
        category: formData.category,
        instructor: formData.instructor,
        level: formData.level,
        duration: formData.duration,
        thumbnailUrl: formData.thumbnailUrl,
        isPublished: formData.isPublished,
      };

      if (isAdmin && formData.instructorId) {
        payload.instructorId = formData.instructorId;
      } else if (!isAdmin && !isEditing) {
        if (user?.id || user?._id) {
          payload.instructorId = user.id || user._id;
        }
        if (user?.email) {
          payload.instructorEmail = user.email;
        }
      }

      const res = isEditing
        ? await updateCourse(courseToEdit._id, payload)
        : await createCourse(payload);

      if (res.success && res.data) {
        onCourseSaved(res.data, isEditing);
        onClose();
      } else {
        setError(res.message || `Failed to ${isEditing ? 'update' : 'create'} course`);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          `Server error ${isEditing ? 'updating' : 'creating'} course`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {isEditing ? 'Edit Course' : 'Add New Course'}
            </h3>
            <p className="text-xs text-slate-500">
              {isEditing
                ? 'Update course details and publish visibility'
                : 'Create a curriculum entry for your organization'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Course Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Distributed Database Systems"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Provide an overview of syllabus learning outcomes..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
              >
                <option value="Engineering">Engineering</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Cloud & DevOps">Cloud & DevOps</option>
                <option value="Product & Design">Product & Design</option>
                <option value="Security">Security</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Level</label>
              <select
                name="level"
                value={formData.level}
                onChange={handleChange}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {isAdmin ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign Instructor
                </label>
                <select
                  name="instructorId"
                  value={formData.instructorId}
                  onChange={(e) => {
                    const selected = instructors.find((u) => u.id === e.target.value);
                    setFormData((prev) => ({
                      ...prev,
                      instructorId: e.target.value,
                      instructor: selected ? selected.name : prev.instructor,
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Unassigned / Keep Current</option>
                  {instructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.email})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Instructor</label>
                <input
                  type="text"
                  name="instructor"
                  value={formData.instructor}
                  readOnly
                  className="w-full px-3 py-2 text-xs border border-slate-200 bg-slate-50 text-slate-600 rounded-lg"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration</label>
              <input
                type="text"
                name="duration"
                value={formData.duration}
                onChange={handleChange}
                placeholder="e.g. 6 weeks"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Thumbnail / Image URL</label>
            <input
              type="url"
              name="thumbnailUrl"
              value={formData.thumbnailUrl}
              onChange={handleChange}
              placeholder="https://images.unsplash.com/..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <input
              type="checkbox"
              name="isPublished"
              checked={formData.isPublished}
              onChange={handleChange}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            <div>
              <span className="text-xs font-semibold text-slate-800 block">
                Publish Course Content
              </span>
              <span className="text-[11px] text-slate-500">
                When enabled, enrolled learners can open this course and take published quizzes.
              </span>
            </div>
          </label>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg shadow-sm shadow-indigo-600/30 transition-all disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isEditing ? (
                <Edit2 className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{isEditing ? 'Save Changes' : 'Create Course'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
