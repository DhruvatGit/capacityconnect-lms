import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import { AuthProvider, useAuth, getHomeRouteForRole } from './context/AuthContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import Sidebar from './components/common/Sidebar';
import Navbar from './components/common/Navbar';
import ChangePasswordModal from './components/common/ChangePasswordModal';
import LoadingSpinner from './components/common/LoadingSpinner';
// Public Auth
import LoginPage from './pages/LoginPage';
// Admin pages
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
// Learner pages
import DashboardPage from './pages/learner/DashboardPage';
import CoursesPage from './pages/learner/CoursesPage';
import CourseDetailPage from './pages/learner/CourseDetailPage';
import AnalyticsPage from './pages/learner/AnalyticsPage';
import LearnerQuizzesPage from './pages/learner/LearnerQuizzesPage';
// Instructor pages
import InstructorDashboardPage from './pages/instructor/InstructorDashboardPage';
import InstructorCoursesPage from './pages/instructor/InstructorCoursesPage';
import InstructorCourseDetailPage from './pages/instructor/InstructorCourseDetailPage';
import InstructorMaterialsPage from './pages/instructor/InstructorMaterialsPage';
import InstructorQuizzesPage from './pages/instructor/InstructorQuizzesPage';
import InstructorAnalyticsPage from './pages/instructor/InstructorAnalyticsPage';
// Shared
import CreateCourseModal from './components/course/CreateCourseModal';
import { getCourses, getMyCourses, seedDemoCourses, deleteCourse } from './services/api';

function RootRedirect() {
  const { isAuthenticated, authLoading, role } = useAuth();
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <LoadingSpinner message="Restoring your session..." />
      </div>
    );
  }
  return <Navigate to={isAuthenticated ? getHomeRouteForRole(role) : '/login'} replace />;
}

function AuthenticatedWorkspace() {
  const { isAuthenticated, canManageCourses, isInstructor, role } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [notification, setNotification] = useState(null);
  const [coursesVersion, setCoursesVersion] = useState(0);

  const showToast = useCallback((title, message) => {
    setNotification({ type: 'success', title, message });
    setTimeout(() => setNotification(null), 5000);
  }, []);

  const fetchCoursesList = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setLoading(true);
      setError('');
      const response = isInstructor ? await getMyCourses() : await getCourses();
      if (response && response.success) {
        setCourses(response.data || []);
        setCoursesVersion((v) => v + 1);
      } else {
        setError(response?.message || 'Could not load courses from backend');
      }
    } catch (err) {
      if (err.response?.status === 401) return;
      console.error('Fetch error:', err);
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to connect to backend server on port 5001'
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isInstructor]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchCoursesList();
    } else {
      setCourses([]);
      setError('');
      setNotification(null);
      setLoading(false);
    }
  }, [isAuthenticated, fetchCoursesList]);

  const handleCourseSaved = async (savedCourse, isEditing) => {
    await fetchCoursesList();
    showToast(
      isEditing ? 'Course Updated Successfully' : 'Course Created Successfully',
      `"${savedCourse.title}" was ${isEditing ? 'updated in' : 'saved to'} the course catalog.`
    );
  };

  const handleOpenCreateModal = () => {
    if (!canManageCourses) return;
    setEditingCourse(null);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (course) => {
    if (!canManageCourses) return;
    setEditingCourse(course);
    setIsCreateModalOpen(true);
  };

  const handleDeleteCourse = async (courseId, courseTitle) => {
    if (!canManageCourses) return;
    try {
      const res = await deleteCourse(courseId);
      if (res && res.success) {
        await fetchCoursesList();
        showToast(
          'Course Deleted',
          `"${courseTitle}" was permanently removed from the catalog.`
        );
      }
    } catch (err) {
      setError('Failed to delete course: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleSeedDemo = async () => {
    if (!canManageCourses) return;
    try {
      setIsSeeding(true);
      setError('');
      const res = await seedDemoCourses();
      if (res && res.success) {
        await fetchCoursesList();
        showToast(
          'Curriculum Refreshed',
          'Sample demonstration courses were synchronized successfully.'
        );
      }
    } catch (err) {
      setError('Failed to seed courses: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSeeding(false);
    }
  };

  const learnerCourseProps = {
    courses,
    loading,
    error,
    onRetry: fetchCoursesList,
    onSeedDemo: handleSeedDemo,
    isSeeding,
  };

  const courseProps = {
    ...learnerCourseProps,
    onOpenCreateModal: handleOpenCreateModal,
    onDeleteCourse: handleDeleteCourse,
    onEditCourse: handleOpenEditModal,
  };

  return (
    <div className="flex h-screen bg-slate-100/70 font-sans text-slate-800 antialiased overflow-hidden">
      <Sidebar onOpenChangePassword={() => setIsChangePasswordOpen(true)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar
          onOpenCreateModal={handleOpenCreateModal}
          onSeedDemo={handleSeedDemo}
          isSeeding={isSeeding}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
        />

        {notification && (
          <div className="mx-6 sm:mx-8 mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl shadow-sm flex items-start justify-between gap-3 text-emerald-800 animate-fadeIn">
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

        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <Routes>
            {/* Admin Portal */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage
                    {...courseProps}
                    onOpenChangePassword={() => setIsChangePasswordOpen(true)}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminUsersPage onCoursesUpdated={fetchCoursesList} />
                </ProtectedRoute>
              }
            />

            {/* Learner Portal */}
            <Route
              path="/learner/dashboard"
              element={
                <ProtectedRoute allowedRoles={['learner']}>
                  <DashboardPage {...learnerCourseProps} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/learner/courses"
              element={
                <ProtectedRoute allowedRoles={['learner']}>
                  <CoursesPage {...learnerCourseProps} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/learner/courses/:id"
              element={
                <ProtectedRoute allowedRoles={['learner']}>
                  <CourseDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/learner/quizzes"
              element={
                <ProtectedRoute allowedRoles={['learner']}>
                  <LearnerQuizzesPage courses={courses} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/learner/analytics"
              element={
                <ProtectedRoute allowedRoles={['learner']}>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />

            {/* Instructor & Admin Course Studio */}
            <Route
              path="/instructor/dashboard"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor']}>
                  <InstructorDashboardPage {...courseProps} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/instructor/courses"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor']}>
                  <InstructorCoursesPage {...courseProps} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/instructor/courses/:id"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor']}>
                  <InstructorCourseDetailPage
                    onEditCourse={handleOpenEditModal}
                    coursesVersion={coursesVersion}
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/instructor/materials"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor']}>
                  <InstructorMaterialsPage courses={courses} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/instructor/quizzes"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor']}>
                  <InstructorQuizzesPage courses={courses} />
                </ProtectedRoute>
              }
            />
            <Route
              path="/instructor/analytics"
              element={
                <ProtectedRoute allowedRoles={['admin', 'instructor']}>
                  <InstructorAnalyticsPage />
                </ProtectedRoute>
              }
            />

            {/* Legacy route redirects */}
            <Route path="/courses" element={<Navigate to="/learner/courses" replace />} />
            <Route path="/courses/:id" element={<Navigate to="/learner/courses/:id" replace />} />
            <Route path="/analytics" element={<Navigate to="/learner/analytics" replace />} />

            {/* Catch-all redirects to the logged-in user's home dashboard */}
            <Route path="*" element={<Navigate to={getHomeRouteForRole(role)} replace />} />
          </Routes>
        </main>
      </div>

      {canManageCourses && (
        <CreateCourseModal
          isOpen={isCreateModalOpen}
          onClose={() => {
            setIsCreateModalOpen(false);
            setEditingCourse(null);
          }}
          onCourseSaved={handleCourseSaved}
          courseToEdit={editingCourse}
        />
      )}

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
        onPasswordChanged={() =>
          showToast('Password Updated', 'Your password has been changed securely.')
        }
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<RootRedirect />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <AuthenticatedWorkspace />
            </ProtectedRoute>
          }
        />
      </Routes>
    </AuthProvider>
  );
}
