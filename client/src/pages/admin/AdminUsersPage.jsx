import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  UserPlus,
  BookOpen,
  GraduationCap,
  Briefcase,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Edit2,
  Save,
  X,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  getUsers,
  createUserAccount,
  updateUserAccount,
  deleteUserAccount,
  getCourses,
  assignCourseInstructor,
  getEnrollments,
  enrollLearner,
  removeEnrollment,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorBanner from '../../components/common/ErrorBanner';

export default function AdminUsersPage({ onCoursesUpdated }) {
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Create user state
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'learner',
  });
  const [creatingUser, setCreatingUser] = useState(false);

  // Edit user name state
  const [editingUserId, setEditingUserId] = useState(null);
  const [editUserName, setEditUserName] = useState('');
  const [deletingUserId, setDeletingUserId] = useState(null);

  // Assign instructor state
  const [assignCourseId, setAssignCourseId] = useState('');
  const [assignInstructorId, setAssignInstructorId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Enroll learner state
  const [enrollCourseId, setEnrollCourseId] = useState('');
  const [enrollLearnerId, setEnrollLearnerId] = useState('');
  const [enrolling, setEnrolling] = useState(false);

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 5000);
  };

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [usersRes, coursesRes, enrollRes] = await Promise.all([
        getUsers(),
        getCourses(),
        getEnrollments(),
      ]);

      const loadedUsers = usersRes?.data || [];
      const loadedCourses = coursesRes?.data || [];
      const loadedEnrollments = enrollRes?.data || [];

      setUsers(loadedUsers);
      setCourses(loadedCourses);
      setEnrollments(loadedEnrollments);

      const activeInstructors = loadedUsers.filter(
        (u) => ['instructor', 'admin'].includes(u.role) && u.isActive
      );
      const activeLearners = loadedUsers.filter((u) => u.role === 'learner' && u.isActive);

      if (loadedCourses.length > 0) {
        setAssignCourseId((prev) =>
          prev && loadedCourses.some((c) => c._id === prev) ? prev : loadedCourses[0]._id
        );
        setEnrollCourseId((prev) =>
          prev && loadedCourses.some((c) => c._id === prev) ? prev : loadedCourses[0]._id
        );
      } else {
        setAssignCourseId('');
        setEnrollCourseId('');
      }
      if (activeInstructors.length > 0) {
        setAssignInstructorId((prev) =>
          prev && activeInstructors.some((u) => u.id === prev) ? prev : activeInstructors[0].id
        );
      } else {
        setAssignInstructorId('');
      }
      if (activeLearners.length > 0) {
        setEnrollLearnerId((prev) =>
          prev && activeLearners.some((u) => u.id === prev) ? prev : activeLearners[0].id
        );
      } else {
        setEnrollLearnerId('');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load organization directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    try {
      setCreatingUser(true);
      const res = await createUserAccount(newUser);
      if (res?.success) {
        showSuccess(res.message || 'User created successfully');
        setNewUser({ name: '', email: '', password: '', role: 'learner' });
        await loadData();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to create user');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    setError('');
    try {
      const res = await updateUserAccount(userId, { role: nextRole });
      if (res?.success) {
        showSuccess('User role updated');
        await loadData();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to update user role');
    }
  };

  const handleToggleActive = async (targetUser) => {
    setError('');
    try {
      const res = await updateUserAccount(targetUser.id, { isActive: !targetUser.isActive });
      if (res?.success) {
        showSuccess(
          `${targetUser.name} ${targetUser.isActive ? 'deactivated' : 'reactivated'}`
        );
        await loadData();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to update status');
    }
  };

  const handleSaveName = async (userId) => {
    if (!editUserName.trim()) return;
    setError('');
    try {
      const res = await updateUserAccount(userId, { name: editUserName.trim() });
      if (res?.success) {
        setEditingUserId(null);
        showSuccess('User name updated');
        await loadData();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to update name');
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!targetUser || targetUser.id === currentUser?.id) return;
    const confirmed = window.confirm(
      `Permanently delete "${targetUser.name}" (${targetUser.email})? This removes their account, enrollments, and quiz records and cannot be undone.`
    );
    if (!confirmed) return;

    setError('');
    try {
      setDeletingUserId(targetUser.id);
      const res = await deleteUserAccount(targetUser.id);
      if (res?.success) {
        if (editingUserId === targetUser.id) {
          setEditingUserId(null);
        }
        showSuccess(res.message || `${targetUser.name} deleted permanently`);
        await loadData();
        if (onCoursesUpdated) onCoursesUpdated();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete user');
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleAssignInstructor = async (e) => {
    e.preventDefault();
    if (!assignCourseId || !assignInstructorId) return;
    setError('');
    try {
      setAssigning(true);
      const res = await assignCourseInstructor(assignCourseId, assignInstructorId);
      if (res?.success) {
        showSuccess(res.message || 'Instructor assigned to course');
        await loadData();
        if (onCoursesUpdated) onCoursesUpdated();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to assign instructor');
    } finally {
      setAssigning(false);
    }
  };

  const handleEnrollLearner = async (e) => {
    e.preventDefault();
    if (!enrollCourseId || !enrollLearnerId) return;
    setError('');
    try {
      setEnrolling(true);
      const res = await enrollLearner({
        courseId: enrollCourseId,
        learnerId: enrollLearnerId,
      });
      if (res?.success) {
        showSuccess(res.message || 'Learner enrolled');
        await loadData();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to enroll learner');
    } finally {
      setEnrolling(false);
    }
  };

  const handleUnenroll = async (enrollmentId) => {
    setError('');
    try {
      const res = await removeEnrollment(enrollmentId);
      if (res?.success) {
        showSuccess('Learner unenrolled from course');
        await loadData();
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to remove enrollment');
    }
  };

  if (loading) {
    return <LoadingSpinner message="Loading users, instructors, and enrollments..." />;
  }

  const instructors = users.filter((u) => ['instructor', 'admin'].includes(u.role) && u.isActive);
  const learners = users.filter((u) => u.role === 'learner' && u.isActive);

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Users, Roles &amp; Course Enrollments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage members in <span className="font-semibold text-slate-700">{currentUser?.organizationName}</span>, assign instructors to courses, and enroll learners.
          </p>
        </div>

        <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm self-start">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'users'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Users &amp; Roles ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('enrollments')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === 'enrollments'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Assignments &amp; Enrollments ({enrollments.length})
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{successMsg}</span>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {activeTab === 'users' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Create User Form */}
          <form
            onSubmit={handleCreateUser}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 h-fit text-xs"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <UserPlus className="w-4 h-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Create Organization User</h2>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                placeholder="e.g. Prof. Ananya Rao"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                placeholder="user@organization.edu"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Initial Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white"
              >
                <option value="learner">Learner</option>
                <option value="instructor">Instructor</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={creatingUser}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-sm transition-colors disabled:opacity-50"
            >
              {creatingUser ? 'Creating User...' : 'Create User'}
            </button>
          </form>

          {/* Users Table */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Organization Members ({users.length})
                </h2>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-mono uppercase text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">User</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    const isEditing = editingUserId === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editUserName}
                                onChange={(e) => setEditUserName(e.target.value)}
                                className="px-2 py-1 border border-slate-300 rounded-lg text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveName(u.id)}
                                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                              >
                                <Save className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserId(null)}
                                className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {u.name} {isSelf && <span className="text-[10px] text-indigo-600">(You)</span>}
                                </p>
                                <p className="text-[11px] text-slate-500">{u.email}</p>
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-3.5">
                          <select
                            value={u.role}
                            disabled={isSelf}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium disabled:opacity-60"
                            aria-label={`Role for ${u.name}`}
                          >
                            <option value="learner">Learner</option>
                            <option value="instructor">Instructor</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>

                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              u.isActive
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {u.isActive ? 'Active' : 'Deactivated'}
                          </span>
                        </td>

                        <td className="px-5 py-3.5 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUserId(u.id);
                              setEditUserName(u.name);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                            title="Edit user name"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(u)}
                                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg ${
                                  u.isActive
                                    ? 'text-rose-600 hover:bg-rose-50'
                                    : 'text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {u.isActive ? (
                                  <>
                                    <UserX className="w-3 h-3" />
                                    <span>Deactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3 h-3" />
                                    <span>Activate</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                disabled={deletingUserId === u.id}
                                onClick={() => handleDeleteUser(u)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 rounded-lg disabled:opacity-50"
                                title={`Delete ${u.name}`}
                                aria-label={`Delete ${u.name}`}
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>{deletingUserId === u.id ? 'Deleting...' : 'Delete'}</span>
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Assign Instructor to Course */}
            <form
              onSubmit={handleAssignInstructor}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 text-xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Briefcase className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-bold text-slate-900">Assign Instructor to Course</h2>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Course</label>
                <select
                  value={assignCourseId}
                  onChange={(e) => setAssignCourseId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  required
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.title} (Current: {c.instructor})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Instructor</label>
                <select
                  value={assignInstructorId}
                  onChange={(e) => setAssignInstructorId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  required
                >
                  {instructors.length === 0 && (
                    <option value="">No active instructors available</option>
                  )}
                  {instructors.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.name} ({inst.email}) — {inst.role}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={assigning || courses.length === 0 || instructors.length === 0}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl shadow-sm disabled:opacity-50"
              >
                {assigning ? 'Assigning...' : 'Assign Instructor'}
              </button>
            </form>

            {/* Enroll Learner into Course */}
            <form
              onSubmit={handleEnrollLearner}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4 text-xs"
            >
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <GraduationCap className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">Enroll Learner in Course</h2>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Course</label>
                <select
                  value={enrollCourseId}
                  onChange={(e) => setEnrollCourseId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  required
                >
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.title} {!c.isPublished ? '(Draft)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Learner</label>
                <select
                  value={enrollLearnerId}
                  onChange={(e) => setEnrollLearnerId(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  required
                >
                  {learners.length === 0 && <option value="">No active learners yet — create one first</option>}
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.email})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={enrolling || courses.length === 0 || learners.length === 0}
                className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-sm disabled:opacity-50"
              >
                {enrolling ? 'Enrolling...' : 'Enroll Learner'}
              </button>
            </form>
          </div>

          {/* Enrollments List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">
                  Active Course Enrollments ({enrollments.length})
                </h2>
              </div>
            </div>

            {enrollments.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No learners enrolled in courses yet. Use the form above to assign a learner to a course.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-mono uppercase text-[11px] border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Learner</th>
                      <th className="px-5 py-3">Course</th>
                      <th className="px-5 py-3">Lesson Completion</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enrollments.map((enr) => (
                      <tr key={enr._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{enr.learnerName}</p>
                          <p className="text-[11px] text-slate-500">{enr.learnerEmail}</p>
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-800">{enr.courseTitle}</td>
                        <td className="px-5 py-3.5 font-mono">
                          {enr.progressPercentage}% ({enr.completedLessonsCount}/{enr.totalLessonsCount})
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                              enr.status === 'completed'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            }`}
                          >
                            {enr.status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleUnenroll(enr._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
