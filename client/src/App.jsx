import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import { PortalProvider } from './context/PortalContext';
import Sidebar from './components/common/Sidebar';
import Navbar from './components/common/Navbar';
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
import InstructorQuizzesPage from './pages/instructor/InstructorQuizzesPage';
import InstructorAnalyticsPage from './pages/instructor/InstructorAnalyticsPage';
// Shared
import CreateCourseModal from './components/course/CreateCourseModal';
import { getCourses, seedDemoCourses, deleteCourse } from './services/api';

export default function App() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [notification, setNotification] = useState(null);
  const [coursesVersion, setCoursesVersion] = useState(0);

  useEffect(() => {
    fetchCoursesList();
  }, []);

  const fetchCoursesList = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await getCourses();
      if (response && response.success) {
        setCourses(response.data || []);
        setCoursesVersion((v) => v + 1);
      } else {
        setError(response?.message || 'Could not load courses from backend');
      }
    } catch (err) {
      console.error('Fetch error:', err);
      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to connect to backend server on port 5001'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCourseSaved = async (savedCourse, isEditing) => {
    await fetchCoursesList();
    setNotification({
      type: 'success',
      title: isEditing ? 'Course Updated Successfully' : 'Course Created Successfully',
      message: `"${savedCourse.title}" was ${isEditing ? 'updated in' : 'saved to'} the course catalog.`,
    });
    setTimeout(() => setNotification(null), 6000);
  };

  const handleOpenCreateModal = () => {
    setEditingCourse(null);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (course) => {
    setEditingCourse(course);
    setIsCreateModalOpen(true);
  };

  const handleDeleteCourse = async (courseId, courseTitle) => {
    try {
      const res = await deleteCourse(courseId);
      if (res && res.success) {
        await fetchCoursesList();
        setNotification({
          type: 'success',
          title: 'Course Deleted',
          message: `"${courseTitle}" was permanently removed from the catalog.`,
        });
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      setError('Failed to delete course: ' + (err.response?.data?.message || err.message));
    }
  };

  const handleSeedDemo = async () => {
    try {
      setIsSeeding(true);
      setError('');
      const res = await seedDemoCourses();
      if (res && res.success) {
        await fetchCoursesList();
        setNotification({
          type: 'success',
          title: 'Curriculum Refreshed',
          message: 'Sample demonstration courses were synchronized successfully.',
        });
        setTimeout(() => setNotification(null), 5000);
      }
    } catch (err) {
      setError('Failed to seed courses: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSeeding(false);
    }
  };

  /** Learner course props (read-only catalog, no edit/delete/create handlers) */
  const learnerCourseProps = {
    courses,
    loading,
    error,
    onRetry: fetchCoursesList,
    onSeedDemo: handleSeedDemo,
    isSeeding,
  };

  /** Instructor course props (full course management handlers) */
  const courseProps = {
    ...learnerCourseProps,
    onOpenCreateModal: handleOpenCreateModal,
    onDeleteCourse: handleDeleteCourse,
    onEditCourse: handleOpenEditModal,
  };

  return (
    <PortalProvider>
      <div className="flex h-screen bg-slate-100/70 font-sans text-slate-800 antialiased overflow-hidden">
        {/* Fixed Left Sidebar — role-aware nav */}
        <Sidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Top Navbar — role badge + switcher */}
          <Navbar
            onOpenCreateModal={handleOpenCreateModal}
            onSeedDemo={handleSeedDemo}
            isSeeding={isSeeding}
          />

          {/* Global Toast Notification */}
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

          {/* Scrollable Viewport */}
          <main className="flex-1 overflow-y-auto p-6 md:p-8">
            <Routes>
              {/* ── Root redirect ── */}
              <Route path="/" element={<Navigate to="/learner/dashboard" replace />} />

              {/* ── Learner Portal ── */}
              <Route
                path="/learner/dashboard"
                element={<DashboardPage {...learnerCourseProps} />}
              />
              <Route
                path="/learner/courses"
                element={<CoursesPage {...learnerCourseProps} />}
              />
              <Route path="/learner/courses/:id" element={<CourseDetailPage />} />
              <Route path="/learner/quizzes" element={<LearnerQuizzesPage courses={courses} />} />
              <Route path="/learner/analytics" element={<AnalyticsPage />} />

              {/* ── Instructor Portal ── */}
              <Route
                path="/instructor/dashboard"
                element={<InstructorDashboardPage {...courseProps} />}
              />
              <Route
                path="/instructor/courses"
                element={<InstructorCoursesPage {...courseProps} />}
              />
              <Route
                path="/instructor/courses/:id"
                element={
                  <InstructorCourseDetailPage
                    onEditCourse={handleOpenEditModal}
                    coursesVersion={coursesVersion}
                  />
                }
              />
              <Route path="/instructor/materials" element={<Navigate to="/instructor/courses" replace />} />
              <Route path="/instructor/quizzes" element={<InstructorQuizzesPage courses={courses} />} />
              <Route path="/instructor/analytics" element={<InstructorAnalyticsPage />} />

              {/* ── Legacy route redirects (backward compat) ── */}
              <Route path="/courses" element={<Navigate to="/learner/courses" replace />} />
              <Route path="/courses/:id" element={<Navigate to="/learner/courses/:id" replace />} />
              <Route path="/analytics" element={<Navigate to="/learner/analytics" replace />} />

              {/* ── Catch-all ── */}
              <Route path="*" element={<Navigate to="/learner/dashboard" replace />} />
            </Routes>
          </main>
        </div>

        {/* Add / Edit Course Modal */}
        <CreateCourseModal
          isOpen={isCreateModalOpen}
          onClose={() => {
            setIsCreateModalOpen(false);
            setEditingCourse(null);
          }}
          onCourseSaved={handleCourseSaved}
          courseToEdit={editingCourse}
        />
      </div>
    </PortalProvider>
  );
}
